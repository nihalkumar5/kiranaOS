"""
KiranaLens — builds every number the Reports > Basket Lab tab shows, from the Instacart dataset.

Input : data/instacart/*.csv  (kaggle.com/datasets/psparks/instacart-market-basket-analysis)
Output: public/insights/instacart.json  (one small file the browser loads)

Run   : python3 analytics/build_insights.py
"""

import json
import time
import warnings
from pathlib import Path

import numpy as np
import pandas as pd
import networkx as nx
from networkx.algorithms.community import greedy_modularity_communities
from sklearn.cluster import KMeans
from sklearn.decomposition import PCA
from sklearn.metrics import roc_auc_score
from sklearn.preprocessing import StandardScaler
import lightgbm as lgb

warnings.filterwarnings("ignore")
ROOT = Path(__file__).resolve().parent.parent
DATA = ROOT / "data" / "instacart"
OUT = ROOT / "public" / "insights" / "instacart.json"
RNG = np.random.default_rng(42)
DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"]  # Instacart's order_dow 0 is read as Sunday
T0 = time.time()


def log(msg):
    print(f"[{time.time() - T0:6.1f}s] {msg}", flush=True)


def r(x, n=4):
    return float(round(float(x), n))


# ---------------------------------------------------------------- load
log("loading csv files")
aisles = pd.read_csv(DATA / "aisles.csv")
depts = pd.read_csv(DATA / "departments.csv")
products = pd.read_csv(DATA / "products.csv")
orders = pd.read_csv(
    DATA / "orders.csv",
    dtype={"order_id": "int32", "user_id": "int32", "order_number": "int16", "order_dow": "int8", "order_hour_of_day": "int8"},
)
prior = pd.read_csv(
    DATA / "order_products__prior.csv",
    dtype={"order_id": "int32", "product_id": "int32", "add_to_cart_order": "int16", "reordered": "int8"},
)
train = pd.read_csv(
    DATA / "order_products__train.csv",
    dtype={"order_id": "int32", "product_id": "int32", "add_to_cart_order": "int16", "reordered": "int8"},
)
log(f"prior rows {len(prior):,}, orders {len(orders):,}")

dept_name = dict(zip(depts.department_id, depts.department))
aisle_name = dict(zip(aisles.aisle_id, aisles.aisle))
pmax = int(products.product_id.max()) + 1
p_dept = np.zeros(pmax, dtype=np.int16)
p_aisle = np.zeros(pmax, dtype=np.int16)
p_dept[products.product_id] = products.department_id
p_aisle[products.product_id] = products.aisle_id
p_name = dict(zip(products.product_id, products.product_name))

omax = int(orders.order_id.max()) + 1
o_dow = np.zeros(omax, dtype=np.int8)
o_hour = np.zeros(omax, dtype=np.int8)
o_user = np.zeros(omax, dtype=np.int32)
o_dow[orders.order_id] = orders.order_dow
o_hour[orders.order_id] = orders.order_hour_of_day
o_user[orders.order_id] = orders.user_id

pid = prior.product_id.to_numpy()
oid = prior.order_id.to_numpy()
reo = prior.reordered.to_numpy()

# ---------------------------------------------------------------- 1. KPIs
log("kpis")
prior_orders = orders[orders.eval_set == "prior"]
basket = prior.groupby("order_id", sort=False).size()
kpis = {
    "orders": int(len(orders)),
    "customers": int(orders.user_id.nunique()),
    "products": int(len(products)),
    "itemsSold": int(len(prior) + len(train)),
    "avgBasket": r(basket.mean(), 1),
    "reorderRate": r(reo.mean(), 3),
    "aisles": int(len(aisles)),
    "departments": int(len(depts)),
    "medianDaysBetween": r(orders.days_since_prior_order.median(), 1),
}

# ---------------------------------------------------------------- 2. rush-hour heatmap, linked to department mix
log("heatmap + department mix per hour")
hm = np.zeros((7, 24), dtype=np.int64)
np.add.at(hm, (orders.order_dow.to_numpy(), orders.order_hour_of_day.to_numpy()), 1)
nd = int(depts.department_id.max()) + 1
cell = (o_dow[oid].astype(np.int64) * 24 + o_hour[oid]) * nd + p_dept[pid]
mix = np.bincount(cell, minlength=7 * 24 * nd).reshape(7, 24, nd)
dept_ids = [int(d) for d in depts.department_id]
heatmap = {
    "days": DAYS,
    "orders": hm.tolist(),
    "deptIds": dept_ids,
    # items per [day][hour][dept] — the page sums whatever cells are brushed
    "deptMix": mix[:, :, dept_ids].tolist(),
}

# ---------------------------------------------------------------- 3. days between orders
log("days between orders")
dsp = orders.days_since_prior_order.dropna().astype(int)
days_hist = np.bincount(dsp, minlength=31)[:31].tolist()

# ---------------------------------------------------------------- 4. department → aisle hierarchy
log("hierarchy")
cnt_p = np.bincount(pid, minlength=pmax)
reo_p = np.bincount(pid, weights=reo, minlength=pmax)
pp = products.assign(n=cnt_p[products.product_id], re=reo_p[products.product_id])
hier = []
for d_id, dgrp in pp.groupby("department_id"):
    kids = []
    for a_id, agrp in dgrp.groupby("aisle_id"):
        n = int(agrp.n.sum())
        if n == 0:
            continue
        top = agrp.nlargest(3, "n")
        kids.append({
            "name": aisle_name[a_id],
            "value": n,
            "reorder": r(agrp.re.sum() / n, 3),
            "top": [p_name[i] for i in top.product_id],
        })
    n = int(dgrp.n.sum())
    if n:
        hier.append({"name": dept_name[d_id], "id": int(d_id), "value": n, "reorder": r(dgrp.re.sum() / n, 3), "children": kids})
hier.sort(key=lambda d: -d["value"])

# ---------------------------------------------------------------- 5. product quadrant
log("product quadrant")
top_p = pp.nlargest(400, "n")
quadrant = [
    {"id": int(row.product_id), "name": row.product_name, "dept": dept_name[row.department_id],
     "orders": int(row.n), "reorder": r(row.re / row.n, 3)}
    for row in top_p.itertuples()
]

# ---------------------------------------------------------------- 6. bought-together rules + network
log("association rules")
TOPN = 120
top_ids = pp.nlargest(TOPN, "n").product_id.to_numpy()
is_top = np.zeros(pmax, dtype=bool)
is_top[top_ids] = True
all_orders = np.unique(oid)
sample_orders = RNG.choice(all_orders, size=min(600_000, len(all_orders)), replace=False)
in_sample = np.zeros(omax, dtype=bool)
in_sample[sample_orders] = True
mask = in_sample[oid]
n_baskets = int(len(sample_orders))
sub = pd.DataFrame({"o": oid[mask], "p": pid[mask]})
supp_single = sub.groupby("p").size()  # every product, so confidence uses true single support
sub = sub[is_top[sub.p.to_numpy()]]
pairs = sub.merge(sub, on="o")
pairs = pairs[pairs.p_x < pairs.p_y]
pc = pairs.groupby(["p_x", "p_y"]).size().rename("n").reset_index()
pc = pc[pc.n >= 150]
rules = []
for row in pc.itertuples():
    for a, b in ((row.p_x, row.p_y), (row.p_y, row.p_x)):
        sa, sb = supp_single[a] / n_baskets, supp_single[b] / n_baskets
        s = row.n / n_baskets
        rules.append({"a": p_name[a], "b": p_name[b], "support": r(s, 5), "confidence": r(s / sa, 4), "lift": r(s / (sa * sb), 3),
                      "deptA": dept_name[p_dept[a]], "deptB": dept_name[p_dept[b]]})
rules.sort(key=lambda x: -x["lift"])
log(f"{len(rules):,} rules from {n_baskets:,} baskets")

pair_lift = {}
for x in rules:
    key = tuple(sorted((x["a"], x["b"])))
    pair_lift[key] = (x["lift"], x["support"])
edges = sorted(pair_lift.items(), key=lambda kv: -kv[1][0])[:320]
G = nx.Graph()
for (a, b), (lift, s) in edges:
    G.add_edge(a, b, weight=lift, support=s)
# keep the biggest connected web of products; tiny islands would only scatter to the edges
G = G.subgraph(max(nx.connected_components(G), key=len)).copy()
communities = sorted(greedy_modularity_communities(G, weight="weight"), key=len, reverse=True)
comm_of = {n: i for i, c in enumerate(communities) for n in c}
for a, b, d in G.edges(data=True):
    d["dist"] = 1.0 / np.log1p(d["weight"])  # stronger lift -> drawn closer
pos = nx.kamada_kawai_layout(G, weight="dist")
name_to_id = {v: k for k, v in p_name.items()}
network = {
    "nodes": [
        {"id": n, "x": r(pos[n][0], 4), "y": r(pos[n][1], 4), "group": int(comm_of[n]),
         "orders": int(cnt_p[name_to_id[n]]), "dept": dept_name[p_dept[name_to_id[n]]], "degree": int(G.degree(n))}
        for n in G.nodes
    ],
    "links": [{"source": a, "target": b, "lift": d["weight"], "support": d["support"]} for a, b, d in G.edges(data=True)],
}

# ---------------------------------------------------------------- 7. what goes into the cart first
log("cart order")
ATC = 10
atc = prior.add_to_cart_order.to_numpy()
m = atc <= ATC
cart = np.zeros((ATC, nd), dtype=np.int64)
np.add.at(cart, (atc[m] - 1, p_dept[pid[m]]), 1)
cart_share = cart / cart.sum(axis=1, keepdims=True)
top_depts = [int(d) for d in np.argsort(-cart.sum(axis=0))[:8]]
cart_order = {
    "positions": list(range(1, ATC + 1)),
    "series": [{"dept": dept_name[d], "share": [r(v, 4) for v in cart_share[:, d]]} for d in top_depts],
}

# ---------------------------------------------------------------- 8. customer segments
log("customer segments")
uo = prior_orders.groupby("user_id").agg(n_orders=("order_number", "max"), avg_gap=("days_since_prior_order", "mean"))
po = pd.DataFrame({"user_id": o_user[oid], "order_id": oid, "reordered": reo, "product_id": pid})
ub = po.groupby("user_id").agg(items=("product_id", "size"), distinct=("product_id", "nunique"), reorder=("reordered", "mean"))
users = uo.join(ub)
users["basket"] = users["items"] / users["n_orders"]
users["avg_gap"] = users["avg_gap"].fillna(30)
feats = ["n_orders", "basket", "avg_gap", "reorder", "distinct"]
X = users[feats].copy()
X["n_orders"] = np.log1p(X["n_orders"])
X["distinct"] = np.log1p(X["distinct"])
Xs = StandardScaler().fit_transform(X)
km = KMeans(n_clusters=4, n_init=10, random_state=42).fit(Xs)
users["seg"] = km.labels_
prof = users.groupby("seg")[feats].mean()
# name each segment from its centre so labels stay right if the clustering changes
order_by_freq = prof["n_orders"].sort_values(ascending=False).index.tolist()
names = {}
names[order_by_freq[0]] = "Loyal regulars"
rest = order_by_freq[1:]
big = prof.loc[rest, "basket"].idxmax()
names[big] = "Big-basket stock-up"
rest = [s for s in rest if s != big]
lapsing = prof.loc[rest, "avg_gap"].idxmax()
names[lapsing] = "Occasional / lapsing"
for s in rest:
    if s != lapsing:
        names[s] = "Steady weekly"
pca = PCA(n_components=2, random_state=42).fit(Xs)
pts_idx = RNG.choice(len(users), size=3000, replace=False)
P = pca.transform(Xs[pts_idx])
segments = {
    "profiles": [
        {"seg": int(s), "name": names[s], "customers": int((users.seg == s).sum()),
         "orders": r(prof.loc[s, "n_orders"], 1), "basket": r(prof.loc[s, "basket"], 1), "gap": r(prof.loc[s, "avg_gap"], 1),
         "reorder": r(prof.loc[s, "reorder"], 3), "distinct": r(prof.loc[s, "distinct"], 0)}
        for s in sorted(names)
    ],
    "points": [{"x": r(P[i, 0], 3), "y": r(P[i, 1], 3), "seg": int(users.seg.iloc[j])} for i, j in enumerate(pts_idx)],
    "explained": [r(v, 3) for v in pca.explained_variance_ratio_],
}

# ---------------------------------------------------------------- 9. will they buy it again? (LightGBM + SHAP)
log("reorder model")
train_orders = orders[orders.eval_set == "train"][["order_id", "user_id", "days_since_prior_order", "order_dow", "order_hour_of_day"]]
mu = RNG.choice(train_orders.user_id.unique(), size=25_000, replace=False)
tu = train_orders[train_orders.user_id.isin(mu)]
in_mu = np.zeros(int(orders.user_id.max()) + 1, dtype=bool)
in_mu[mu] = True
pm = po[in_mu[po.user_id.to_numpy()]].copy()
pm["order_number"] = orders.set_index("order_id").order_number.reindex(pm.order_id).to_numpy()
pm["atc"] = atc[in_mu[o_user[oid]]]
up = pm.groupby(["user_id", "product_id"]).agg(up_orders=("order_id", "size"), up_last=("order_number", "max"), up_cartpos=("atc", "mean")).reset_index()
up = up.merge(users[["n_orders", "basket", "avg_gap", "reorder"]].rename(columns={"reorder": "u_reorder"}), left_on="user_id", right_index=True)
up["up_rate"] = up.up_orders / up.n_orders
up["orders_since"] = up.n_orders - up.up_last
p_stats = pd.DataFrame({"p_popularity": cnt_p, "p_reorder": np.divide(reo_p, cnt_p, out=np.zeros(pmax), where=cnt_p > 0)})
up = up.join(p_stats, on="product_id")
up = up.merge(tu, on="user_id")
label = set(zip(train.order_id, train.product_id))
up["y"] = [(o, p) in label for o, p in zip(up.order_id, up.product_id)]
FEATS = {
    "up_rate": "Share of my orders with this item",
    "orders_since": "Orders since I last bought it",
    "up_orders": "Times I bought it",
    "p_reorder": "Item's overall reorder rate",
    "days_since_prior_order": "Days since my last order",
    "up_cartpos": "Usual cart position",
    "u_reorder": "My overall reorder habit",
    "n_orders": "My total orders",
    "basket": "My usual basket size",
    "p_popularity": "Item popularity",
}
cols = list(FEATS)
users_arr = up.user_id.unique()
RNG.shuffle(users_arr)
test_users = set(users_arr[: len(users_arr) // 5])
is_test = up.user_id.isin(test_users).to_numpy()
Xtr, ytr = up.loc[~is_test, cols], up.loc[~is_test, "y"]
Xte, yte = up.loc[is_test, cols], up.loc[is_test, "y"]
model = lgb.LGBMClassifier(n_estimators=300, learning_rate=0.05, num_leaves=63, subsample=0.8, subsample_freq=1, colsample_bytree=0.8, verbose=-1, random_state=42)
model.fit(Xtr, ytr)
pred = model.predict_proba(Xte)[:, 1]
auc = roc_auc_score(yte, pred)
thr = 0.21
tp = ((pred >= thr) & yte).sum()
precision = tp / max((pred >= thr).sum(), 1)
recall = tp / max(yte.sum(), 1)
log(f"AUC {auc:.3f}, rows {len(up):,}")
xs = Xte.sample(n=min(1500, len(Xte)), random_state=42)
contrib = model.predict(xs, pred_contrib=True)[:, :-1]  # LightGBM's own SHAP values; last column is the bias
xs_norm = (xs - xs.quantile(0.02)) / (xs.quantile(0.98) - xs.quantile(0.02)).replace(0, 1)
xs_norm = xs_norm.clip(0, 1)
importance = np.abs(contrib).mean(axis=0)
order = np.argsort(-importance)
model_out = {
    "auc": r(auc, 3),
    "precision": r(precision, 3),
    "recall": r(recall, 3),
    "threshold": thr,
    "rows": int(len(up)),
    "positiveRate": r(up.y.mean(), 3),
    "features": [
        {"key": cols[i], "label": FEATS[cols[i]], "importance": r(importance[i], 4),
         "shap": [r(v, 3) for v in contrib[:, i]], "value": [r(v, 3) for v in xs_norm.iloc[:, i]]}
        for i in order
    ],
}

# ---------------------------------------------------------------- write
OUT.parent.mkdir(parents=True, exist_ok=True)
payload = {
    "source": "Instacart Online Grocery Shopping Dataset 2017 · kaggle.com/datasets/psparks/instacart-market-basket-analysis",
    "kpis": kpis,
    "heatmap": heatmap,
    "daysBetween": days_hist,
    "hierarchy": hier,
    "quadrant": quadrant,
    "rules": rules[:400],
    "network": network,
    "cartOrder": cart_order,
    "segments": segments,
    "model": model_out,
    "departments": {int(k): v for k, v in dept_name.items()},
}
OUT.write_text(json.dumps(payload, separators=(",", ":")))
log(f"wrote {OUT.relative_to(ROOT)} ({OUT.stat().st_size / 1e6:.2f} MB)")
