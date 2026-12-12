'use client';

// Basket Lab — the DVA visual-analytics tab of Reports.
// Reads /insights/instacart.json (built by analytics/build_insights.py) and draws every chart as plain SVG.
// Linked views: brushing heatmap cells drives the department-mix chart; picking a department
// (sunburst, mix bars, or the chip row) highlights it in the quadrant, network and rules.

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowDown, Play, Pause, Check, X as XIcon, Search } from 'lucide-react';

/* ------------------------------------------------------------------ palette (dataviz reference instance, light) */
const SERIES = ['#257de0', '#f47230', '#00b894', '#f2a600', '#ee7fac', '#008a17', '#6a4ce2', '#ec4647'];
// sequential = one hue (the app's gold), light -> dark
const SEQ = ['#fdf3d7', '#fbe7b0', '#f8d98a', '#f4c865', '#efb544', '#e5a02a', '#d48a16', '#bd760c', '#a36309', '#895209', '#6f430b', '#56350b', '#3f270a'];
// single-series marks (no department identity) use the brand gold
const PRIMARY = '#b87806';
const DIV_LO = '#257de0';
const DIV_MID = '#efefef';
const DIV_HI = '#ec4647';
const INK = '#191919';
const INK2 = '#666666';
const GRID = '#e7e7e7';
const AXIS = '#c2c2c2';
const MUTED = '#d4d4d4';

/* ------------------------------------------------------------------ types */
type Leaf = { name: string; value: number; reorder: number; top: string[] };
type Dept = { name: string; id: number; value: number; reorder: number; children: Leaf[] };
type Rule = { a: string; b: string; support: number; confidence: number; lift: number; deptA: string; deptB: string };
type Insights = {
  source: string;
  kpis: Record<string, number>;
  heatmap: { days: string[]; orders: number[][]; deptIds: number[]; deptMix: number[][][] };
  daysBetween: number[];
  hierarchy: Dept[];
  quadrant: { id: number; name: string; dept: string; orders: number; reorder: number }[];
  rules: Rule[];
  network: {
    nodes: { id: string; x: number; y: number; group: number; orders: number; dept: string; degree: number }[];
    links: { source: string; target: string; lift: number; support: number }[];
  };
  cartOrder: { positions: number[]; series: { dept: string; share: number[] }[] };
  segments: {
    profiles: { seg: number; name: string; customers: number; orders: number; basket: number; gap: number; reorder: number; distinct: number }[];
    points: { x: number; y: number; seg: number }[];
    explained: number[];
  };
  model: {
    auc: number; precision: number; recall: number; threshold: number; rows: number; positiveRate: number;
    features: { key: string; label: string; importance: number; shap: number[]; value: number[] }[];
  };
  departments: Record<string, string>;
};

/* ------------------------------------------------------------------ helpers */
const fmt = (n: number) => (n >= 1e7 ? `${(n / 1e7).toFixed(2)} Cr` : n >= 1e5 ? `${(n / 1e5).toFixed(1)} L` : n >= 1e3 ? `${(n / 1e3).toFixed(1)}K` : `${Math.round(n)}`);
const pct = (n: number, d = 0) => `${(n * 100).toFixed(d)}%`;
const title = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const hourLabel = (h: number) => (h === 0 ? '12a' : h < 12 ? `${h}a` : h === 12 ? '12p' : `${h - 12}p`);

function seq(t: number) {
  const i = Math.max(0, Math.min(SEQ.length - 1, Math.round(t * (SEQ.length - 1))));
  return SEQ[i];
}
function hexToRgb(h: string) {
  const n = parseInt(h.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
function mix(a: string, b: string, t: number) {
  const A = hexToRgb(a), B = hexToRgb(b);
  return `rgb(${A.map((v, i) => Math.round(v + (B[i] - v) * t)).join(',')})`;
}
// diverging: 0 -> blue, 0.5 -> gray, 1 -> red
const diverge = (t: number) => (t < 0.5 ? mix(DIV_LO, DIV_MID, t * 2) : mix(DIV_MID, DIV_HI, (t - 0.5) * 2));

function arc(cx: number, cy: number, r0: number, r1: number, a0: number, a1: number) {
  const large = a1 - a0 > Math.PI ? 1 : 0;
  const p = (r: number, a: number) => `${cx + r * Math.sin(a)},${cy - r * Math.cos(a)}`;
  return `M${p(r1, a0)}A${r1},${r1} 0 ${large} 1 ${p(r1, a1)}L${p(r0, a1)}A${r0},${r0} 0 ${large} 0 ${p(r0, a0)}Z`;
}

/* ------------------------------------------------------------------ small UI pieces */
type Tip = { x: number; y: number; rows: { k?: string; v: string; c?: string }[] } | null;

function Tooltip({ tip }: { tip: Tip }) {
  if (!tip) return null;
  return (
    <div
      className="pointer-events-none absolute z-30 min-w-[140px] max-w-[260px] rounded-xl bg-white px-3 py-2 text-[11px] shadow-lg ring-1 ring-black/10"
      style={{ left: tip.x + 14, top: tip.y + 14 }}
    >
      {tip.rows.map((r, i) => (
        <div key={i} className="flex items-center gap-2 py-0.5">
          {r.c ? <span className="inline-block h-[2px] w-3 rounded" style={{ background: r.c }} /> : null}
          <span className={i === 0 ? 'font-black text-slate-900' : 'font-bold text-slate-900'}>{r.v}</span>
          {r.k ? <span className="text-slate-500">{r.k}</span> : null}
        </div>
      ))}
    </div>
  );
}

function useTip() {
  const [tip, setTip] = useState<Tip>(null);
  const show = (e: React.PointerEvent | React.MouseEvent, rows: NonNullable<Tip>['rows']) => {
    const box = (e.currentTarget as Element).closest('[data-tipbox]')?.getBoundingClientRect();
    if (!box) return;
    setTip({ x: e.clientX - box.left, y: e.clientY - box.top, rows });
  };
  return { tip, show, hide: () => setTip(null) };
}

function Panel({ n, title: t, takeaway, children, right, wide, read, act }: { n: number; title: string; takeaway?: React.ReactNode; children: React.ReactNode; right?: React.ReactNode; wide?: boolean; read?: React.ReactNode; act?: React.ReactNode }) {
  return (
    <section id={`q${n}`} className={`scroll-mt-24 flex flex-col rounded-2xl bg-white p-6 ring-1 ring-slate-200 ${wide ? 'lg:col-span-2' : ''}`}>
      <div className="mb-4 flex items-start justify-between gap-4">
        <div className="min-w-0">
          <h3 className="font-display text-xl font-medium leading-snug text-slate-900 text-balance">
            <span className="mr-2 tabular-nums text-brand-700">{n}</span>{t}
          </h3>
          {takeaway ? <p className="mt-1.5 max-w-[68ch] text-[15px] leading-relaxed text-slate-700 text-pretty">{takeaway}</p> : null}
        </div>
        {right}
      </div>
      <div className="flex-1">{children}</div>
      {read || act ? (
        <dl className={`mt-5 grid gap-x-8 gap-y-3 border-t border-slate-100 pt-4 text-sm leading-relaxed ${read && act ? 'sm:grid-cols-2' : ''}`}>
          {read ? <div><dt className="font-semibold text-slate-900">Reading it</dt><dd className="mt-0.5 text-slate-600">{read}</dd></div> : null}
          {act ? <div><dt className="font-semibold" style={{ color: '#166534' }}>In the shop</dt><dd className="mt-0.5 text-slate-700">{act}</dd></div> : null}
        </dl>
      ) : null}
    </section>
  );
}

type Quiz = { q: string; options: string[]; correct: number };

function Act({ n, title: t, question, method, answer, owner, quiz }: { n: number; title: string; question: string; method: string; answer: React.ReactNode; owner: React.ReactNode; quiz: Quiz }) {
  const [pick, setPick] = useState<number | null>(null);
  const [shown, setShown] = useState(false);
  const revealed = shown || pick !== null;
  const right = pick === quiz.correct;
  return (
    <header id={`act${n}`} className="scroll-mt-24 lg:col-span-2 mt-12 border-t border-slate-300 pt-8 first:mt-2">
      <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1">
        <h2 className="font-display text-[2rem] font-medium leading-tight tracking-[-0.01em] text-slate-900 text-balance">
          <span className="text-brand-700">{n}.</span> {t}
        </h2>
        <p className="text-sm text-slate-500">{method}</p>
      </div>
      <p className="mt-1 text-[15px] text-slate-600">{question}</p>

      <div className="mt-6 rounded-2xl bg-white p-5 ring-1 ring-slate-200 sm:p-6">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <p className="text-[17px] font-semibold text-slate-900">{quiz.q}</p>
          {!revealed ? <button onClick={() => setShown(true)} className="cursor-pointer text-sm font-medium text-slate-500 underline decoration-slate-300 underline-offset-4 hover:text-slate-800">Show me the answer</button> : null}
        </div>
        {!revealed ? <p className="mt-1 text-sm text-slate-500">Take a guess first.</p> : null}
        <div className="mt-4 grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
          {quiz.options.map((o, i) => {
            const isRight = revealed && i === quiz.correct;
            const isWrong = pick === i && i !== quiz.correct;
            return (
              <button
                key={o}
                disabled={revealed}
                onClick={() => setPick(i)}
                className={`flex min-h-12 items-center justify-between gap-2 rounded-xl px-4 py-2.5 text-left text-sm font-medium transition-colors duration-200 ${
                  isRight ? 'text-slate-900' : isWrong ? 'text-slate-900' : revealed ? 'bg-slate-50 text-slate-400' : 'cursor-pointer bg-slate-50 text-slate-800 ring-1 ring-slate-200 hover:bg-white hover:ring-brand-400'
                }`}
                style={isRight ? { background: '#ecfdf3', boxShadow: 'inset 0 0 0 1.5px #16a34a' } : isWrong ? { background: '#fef2f2', boxShadow: 'inset 0 0 0 1.5px #dc2626' } : undefined}
              >
                <span>{o}</span>
                {isRight ? <Check className="h-4 w-4 shrink-0" style={{ color: '#16a34a' }} aria-label="correct" /> : isWrong ? <XIcon className="h-4 w-4 shrink-0" style={{ color: '#dc2626' }} aria-label="wrong" /> : null}
              </button>
            );
          })}
        </div>
        {revealed ? (
          <div className="mt-5 border-t border-slate-100 pt-5">
            {pick !== null ? <p className="mb-2 text-sm font-semibold" style={{ color: right ? '#15803d' : '#b91c1c' }}>{right ? 'Right, the data agrees.' : 'Not this one. Most people guess wrong here too.'}</p> : null}
            <p className="max-w-[72ch] text-[17px] leading-relaxed text-slate-900 text-pretty">{answer}</p>
            <p className="mt-3 max-w-[72ch] text-[15px] leading-relaxed text-slate-700"><span className="font-semibold" style={{ color: '#166534' }}>What the owner should do: </span>{owner}</p>
          </div>
        ) : null}
      </div>
    </header>
  );
}

/* sticky bar: which part you are in + the active department filter */
function StickyNav({ dept, setDept }: { dept: string | null; setDept: (d: string | null) => void }) {
  const [active, setActive] = useState(0);
  useEffect(() => {
    const onScroll = () => {
      let a = 0;
      for (let i = 1; i <= 4; i++) {
        const el = document.getElementById(`act${i}`);
        if (el && el.getBoundingClientRect().top < window.innerHeight * 0.4) a = i;
      }
      setActive(a);
    };
    document.addEventListener('scroll', onScroll, true);
    window.addEventListener('scroll', onScroll);
    // layout also moves when quiz answers open, so re-check a few times a second
    const iv = setInterval(onScroll, 400);
    onScroll();
    return () => { document.removeEventListener('scroll', onScroll, true); window.removeEventListener('scroll', onScroll); clearInterval(iv); };
  }, []);
  const parts = ['When and what', 'Who comes back', 'Bought together', 'Predict'];
  return (
    <nav aria-label="Parts" className="sticky top-0 z-20 -mx-2 flex flex-wrap items-center gap-x-1 gap-y-1 border-b border-slate-200 bg-[#f7f6f2] px-2 py-2">
      {parts.map((p, i) => (
        <button
          key={p}
          onClick={() => document.getElementById(`act${i + 1}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' })}
          aria-current={active === i + 1 ? 'step' : undefined}
          className={`cursor-pointer rounded-lg px-3 py-1.5 text-sm transition-colors duration-200 ${active === i + 1 ? 'bg-white font-semibold text-slate-900 ring-1 ring-slate-200' : 'text-slate-500 hover:text-slate-900'}`}
        >
          <span className="mr-1.5 tabular-nums text-brand-700">{i + 1}</span>{p}
        </button>
      ))}
      {dept ? (
        <button onClick={() => setDept(null)} className="ml-auto flex cursor-pointer items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm text-slate-700 hover:bg-white">
          Showing <b className="font-semibold text-slate-900">{title(dept)}</b> <XIcon className="h-3.5 w-3.5" aria-label="clear" />
        </button>
      ) : null}
    </nav>
  );
}

/* "What goes with…?" — pick a product, see its partners from the association rules */
function GoesWith({ data }: { data: Insights }) {
  const byA = useMemo(() => {
    const m = new Map<string, Rule[]>();
    data.rules.forEach(r => { if (!m.has(r.a)) m.set(r.a, []); m.get(r.a)!.push(r); });
    m.forEach(v => v.sort((x, y) => y.lift - x.lift));
    return m;
  }, [data]);
  const products = useMemo(() => [...byA.keys()].sort((a, b) => byA.get(b)!.length - byA.get(a)!.length || byA.get(b)![0].lift - byA.get(a)![0].lift), [byA]);
  const [sel, setSel] = useState(products[0]);
  const [q, setQ] = useState('');
  const matches = q ? products.filter(p => p.toLowerCase().includes(q.toLowerCase())).slice(0, 12) : products.slice(0, 12);
  const partners = (byA.get(sel) || []).slice(0, 5);
  const maxLift = Math.max(...partners.map(r => r.lift), 1);
  return (
    <section className="lg:col-span-2 rounded-2xl bg-white p-6 ring-1 ring-slate-200">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="max-w-[60ch]">
          <h3 className="font-display text-xl font-medium text-slate-900">Pick a product. What else goes in that basket?</h3>
          <p className="mt-1.5 text-[15px] text-slate-600">Straight from the association rules. Try it on someone in the room.</p>
        </div>
        <label className="relative w-full sm:w-72">
          <span className="sr-only">Search products</span>
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" aria-hidden />
          <input value={q} onChange={e => setQ(e.target.value)} placeholder={`Search ${products.length} products`} className="h-11 w-full rounded-xl bg-slate-50 pl-10 pr-3 text-sm text-slate-900 ring-1 ring-slate-200 outline-none focus:bg-white focus:ring-2 focus:ring-brand-400" />
        </label>
      </div>
      <div className="mt-4 flex flex-wrap gap-1.5">
        {matches.map(p => (
          <button key={p} onClick={() => setSel(p)} aria-pressed={sel === p}
            className={`cursor-pointer rounded-lg px-3 py-1.5 text-sm transition-colors duration-200 ${sel === p ? 'bg-slate-900 text-white' : 'bg-slate-50 text-slate-700 ring-1 ring-slate-200 hover:bg-white'}`}>{p}</button>
        ))}
        {!matches.length ? <span className="text-sm text-slate-600">“{q}” is not in any strong rule. Very popular items (like bananas) land in almost every basket, so no single partner stands out above chance.</span> : null}
      </div>
      <div className="mt-6 grid gap-6 lg:grid-cols-[minmax(0,15rem)_1fr]">
        <p className="text-[15px] leading-relaxed text-slate-600">Customers who buy <span className="block font-display text-2xl font-medium leading-snug text-slate-900">{sel}</span> also tend to buy the items on the right.</p>
        <ol className="divide-y divide-slate-100">
          {partners.map(r => (
            <li key={sel + r.b} className="grid grid-cols-[1fr_auto] items-center gap-x-4 gap-y-1.5 py-3 sm:grid-cols-[minmax(0,1fr)_10rem_6rem]">
              <span className="font-medium text-slate-900">{r.b}</span>
              <span className="text-sm text-slate-600 sm:order-last sm:text-right"><b className="font-semibold tabular-nums text-slate-900">{r.lift.toFixed(1)}×</b> chance</span>
              <span className="col-span-2 flex items-center gap-2 sm:col-span-1" title={`${pct(r.confidence)} of buyers also take it`}>
                <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-slate-100"><span className="block h-full rounded-full" style={{ width: `${(r.lift / maxLift) * 100}%`, background: PRIMARY }} /></span>
                <span className="w-9 text-right text-xs tabular-nums text-slate-500">{pct(r.confidence)}</span>
              </span>
            </li>
          ))}
        </ol>
      </div>
      <p className="mt-3 text-xs text-slate-500">“5×” means five times more likely than an average shopper. The percentage is how many of these buyers also take the item.</p>
    </section>
  );
}

function DataTable({ head, rows }: { head: string[]; rows: (string | number)[][] }) {
  return (
    <details className="mt-3 text-[11px]">
      <summary className="cursor-pointer font-bold text-slate-500 hover:text-slate-800">View data table</summary>
      <div className="mt-2 max-h-60 overflow-auto rounded-lg border border-slate-100">
        <table className="w-full text-left tabular-nums">
          <thead className="sticky top-0 bg-slate-50 text-slate-500">
            <tr>{head.map(h => <th key={h} className="px-2 py-1 font-bold">{h}</th>)}</tr>
          </thead>
          <tbody>
            {rows.map((r, i) => (
              <tr key={i} className="border-t border-slate-100">{r.map((c, j) => <td key={j} className="px-2 py-1 text-slate-700">{c}</td>)}</tr>
            ))}
          </tbody>
        </table>
      </div>
    </details>
  );
}

/* ================================================================== main */
export default function BasketLab() {
  const [data, setData] = useState<Insights | null>(null);
  const [error, setError] = useState(false);
  const [cells, setCells] = useState<Set<string>>(new Set());
  const [dept, setDept] = useState<string | null>(null);

  useEffect(() => {
    fetch('/insights/instacart.json')
      .then(r => (r.ok ? r.json() : Promise.reject()))
      .then(setData)
      .catch(() => setError(true));
  }, []);

  if (error)
    return (
      <div className="mx-auto max-w-md rounded-2xl border border-slate-200 bg-white p-6 text-center text-xs text-slate-500">
        Basket Lab data not found. Run <code className="font-mono">python3 analytics/build_insights.py</code> first.
      </div>
    );
  if (!data)
    return (
      <div className="flex h-80 flex-col items-center justify-center gap-3">
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-brand-500/30 border-t-brand-600" />
        <span className="text-sm text-slate-500">Loading the analysis…</span>
      </div>
    );

  // fixed department colours: the 7 biggest departments get slots 1–7, everything else is "Other"
  const deptOrder = data.hierarchy.map(d => d.name);
  const deptColor = (name: string) => {
    const i = deptOrder.indexOf(name);
    return i >= 0 && i < 7 ? SERIES[i] : MUTED;
  };

  return (
    <div className="space-y-5">
      <Intro data={data} dept={dept} setDept={setDept} deptOrder={deptOrder} deptColor={deptColor} />
      <StickyNav dept={dept} setDept={setDept} />
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Act n={1} title="When & what do people buy?" question="Rush hours and the department mix inside them" method="Aggregation · linked brushing"
          quiz={{ q: 'When do most orders come in?', options: ['Early morning, 6–9 am', 'Daytime, 9 am–5 pm', 'Evening, 6–10 pm', 'Late night'], correct: 1 }}
          answer={<>Orders pile up from <b>9 am to 5 pm</b>, and <b>Sunday + Monday</b> alone bring 35% of the week&apos;s orders. Produce and dairy are almost <b>half of everything sold</b>.</>}
          owner={<>Put an extra hand at the counter on Sunday and Monday daytime, and restock vegetables and milk <b>before 9 am</b>.</>} />
        <Heatmap data={data} cells={cells} setCells={setCells} />
        <DeptMix data={data} cells={cells} dept={dept} setDept={setDept} />
        <Act n={2} title="Who comes back, and for what?" question="Visit gaps, daily-need shelves and staple products" method="Distributions · hierarchy · log scale"
          quiz={{ q: 'How soon do most customers come back?', options: ['Within a week', 'After about 2 weeks', 'After a month', 'Hardly ever'], correct: 0 }}
          answer={<><b>Half of repeat visits happen within 7 days</b>, with a second bump at 30 days. <b>59%</b> of items in a basket were bought before; dairy &amp; eggs are refilled most (67%).</>}
          owner={<>Never run out of the top-right &quot;staples&quot; in chart 5, and keep the fast-repeat shelves (milk, eggs, fruit) full every week.</>} />
        <DaysBetween data={data} />
        <Sunburst data={data} dept={dept} setDept={setDept} />
        <Quadrant data={data} dept={dept} />
        <CartOrder data={data} />
        <Act n={3} title="What goes in the basket together?" question="Product pairs, communities and if-then rules" method="Apriori rules · network communities"
          quiz={{ q: 'Someone buys frozen blueberries. How much more likely are they to buy strawberries too?', options: ['No difference', 'About 2×', 'About 5×', 'About 24×'], correct: 3 }}
          answer={<>Some products travel together far more than chance: a shopper buying frozen blueberries is <b>24× more likely</b> to also buy strawberries. {data.rules.filter(r => r.lift >= 5).length} of the {data.rules.length} rules have a lift above 5.</>}
          owner={<>Shelve strongly linked items side by side and build <b>combo offers</b> from the pairs with the highest lift.</>} />
        <GoesWith data={data} />
        <Network data={data} dept={dept} />
        <Rules data={data} dept={dept} />
        <Act n={4} title="Can we predict the customer?" question="Customer segments and a reorder model you can explain" method="K-means + PCA · LightGBM + SHAP"
          quiz={{ q: 'What best predicts that a customer will buy an item again?', options: ['The item’s price', 'Day of the week', 'How recently they last bought it', 'Size of their basket'], correct: 2 }}
          answer={<>Customers fall into <b>4 types</b>: loyal regulars, steady weekly, big-basket stock-up and occasional. The reorder model scores <b>AUC 0.83</b>, and its strongest signal is <b>how recently the customer last bought that item</b>.</>}
          owner={<>Reward loyal regulars, send a WhatsApp reminder to occasional customers, and stock up on items the model says are &quot;due&quot;.</>} />
        <Segments data={data} />
        <Shap data={data} />
      </div>
      <p className="text-xs text-slate-500">
        Source: {data.source}. Day-of-week codes are read as 0 = Sunday. Days between orders is capped at 30 in the data.
      </p>
    </div>
  );
}

/* ------------------------------------------------------------------ 0. intro + KPI strip + department filter */
function Intro({ data, dept, setDept, deptOrder, deptColor }: { data: Insights; dept: string | null; setDept: (d: string | null) => void; deptOrder: string[]; deptColor: (n: string) => string }) {
  const k = data.kpis;
  const stats: [string, string][] = [
    [fmt(k.orders), 'orders'],
    [fmt(k.customers), 'customers'],
    [fmt(k.products), 'products'],
    [fmt(k.itemsSold), 'items sold'],
    [`${k.avgBasket}`, 'items per basket'],
    [pct(k.reorderRate), 'bought again'],
  ];
  const questions = [
    'When and what do people buy?',
    'Who comes back, and for what?',
    'What goes in the basket together?',
    'Can we predict the customer?',
  ];
  const steps: [string, string][] = [
    ['Data', 'Instacart 2017 orders from Kaggle, 6 CSV files'],
    ['Clean and join', 'pandas, 3.4 crore order lines'],
    ['Mine', 'Apriori rules and a NetworkX product graph'],
    ['Model', 'K-means segments, LightGBM with SHAP'],
  ];
  return (
    <div>
      <div className="grid gap-10 pt-2 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
        <div>
          <p className="text-sm text-slate-500">KiranaLens, a data visual analytics project</p>
          <h2 className="mt-3 font-display text-[2.75rem] font-medium leading-[1.08] tracking-[-0.015em] text-slate-900 text-balance">
            A kirana owner runs the shop on gut feel. What would the data tell them?
          </h2>
          <p className="mt-5 max-w-[62ch] text-[17px] leading-relaxed text-slate-600 text-pretty">
            Small grocery stores decide stock, timing and offers from memory. We took {fmt(k.orders)} real grocery orders, asked the four questions a shop owner faces every day, and put the answers inside the billing app they already use.
          </p>
          <button onClick={() => document.getElementById('act1')?.scrollIntoView({ behavior: 'smooth', block: 'start' })}
            className="mt-7 inline-flex h-12 cursor-pointer items-center gap-2 rounded-xl bg-slate-900 px-5 text-sm font-semibold text-white transition-colors duration-200 hover:bg-slate-800">
            Start with question 1 <ArrowDown className="h-4 w-4" aria-hidden />
          </button>
        </div>
        <div className="lg:pt-9">
          <p className="text-sm font-semibold text-slate-900">How the analysis was built</p>
          <ol className="mt-3 border-l border-slate-300">
            {steps.map(([a, b], i) => (
              <li key={a} className="relative pb-4 pl-5 last:pb-0">
                <span aria-hidden className="absolute -left-[4.5px] top-[7px] h-2 w-2 rounded-full" style={{ background: i === 3 ? PRIMARY : '#a8a29e' }} />
                <p className="text-[15px] font-semibold text-slate-900">{a}</p>
                <p className="text-sm text-slate-600">{b}</p>
              </li>
            ))}
          </ol>
        </div>
      </div>

      <dl className="mt-10 grid grid-cols-2 gap-y-5 border-y border-slate-300 py-5 sm:grid-cols-3 lg:grid-cols-6">
        {stats.map(([v, l]) => (
          <div key={l} className="pr-4">
            <dt className="sr-only">{l}</dt>
            <dd className="font-display text-[1.75rem] font-medium leading-none tabular-nums text-slate-900">{v}</dd>
            <dd className="mt-1.5 text-sm text-slate-500">{l}</dd>
          </div>
        ))}
      </dl>

      <ol className="mt-8 grid gap-x-8 gap-y-4 sm:grid-cols-2 lg:grid-cols-4">
        {questions.map((q, i) => (
          <li key={q}>
            <a href={`#act${i + 1}`} onClick={e => { e.preventDefault(); document.getElementById(`act${i + 1}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' }); }}
              className="group block border-t-2 border-slate-200 pt-3 transition-colors duration-200 hover:border-brand-500">
              <span className="text-sm tabular-nums text-brand-700">Question {i + 1}</span>
              <span className="mt-0.5 block text-[17px] font-semibold leading-snug text-slate-900 group-hover:text-brand-800">{q}</span>
            </a>
          </li>
        ))}
      </ol>

      <div className="mt-10 flex flex-wrap items-center gap-1.5" role="toolbar" aria-label="Highlight a department">
        <span className="mr-2 text-sm text-slate-600">Highlight a department in every chart:</span>
        <button onClick={() => setDept(null)} aria-pressed={dept === null} className={`cursor-pointer rounded-lg px-3 py-1.5 text-sm transition-colors duration-200 ${dept === null ? 'bg-slate-900 text-white' : 'bg-white text-slate-700 ring-1 ring-slate-200 hover:ring-slate-300'}`}>All</button>
        {deptOrder.slice(0, 10).map(d => (
          <button
            key={d}
            onClick={() => setDept(dept === d ? null : d)}
            aria-pressed={dept === d}
            className={`flex cursor-pointer items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm transition-colors duration-200 ${dept === d ? 'bg-slate-900 text-white' : 'bg-white text-slate-700 ring-1 ring-slate-200 hover:ring-slate-300'}`}
          >
            <span className="h-2 w-2 rounded-full" style={{ background: deptColor(d) }} />
            {title(d)}
          </button>
        ))}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ 1. rush-hour heatmap (brushable) */
function Heatmap({ data, cells, setCells }: { data: Insights; cells: Set<string>; setCells: (s: Set<string>) => void }) {
  const { tip, show, hide } = useTip();
  const [drag, setDrag] = useState<{ d: number; h: number } | null>(null);
  const [hover, setHover] = useState<{ d: number; h: number } | null>(null);
  const [playH, setPlayH] = useState<number | null>(null);
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);
  const hoursSet = (hs: number[]) => { const x = new Set<string>(); for (let d = 0; d < 7; d++) hs.forEach(h => x.add(`${d}-${h}`)); return x; };
  const stop = () => { if (timer.current) clearInterval(timer.current); timer.current = null; setPlayH(null); };
  const play = () => {
    if (timer.current) return stop();
    let h = 6;
    setPlayH(h); setCells(hoursSet([h]));
    timer.current = setInterval(() => {
      h += 1;
      if (h > 23) { stop(); return; }
      setPlayH(h); setCells(hoursSet([h]));
    }, 750);
  };
  useEffect(() => () => { if (timer.current) clearInterval(timer.current); }, []);
  const presets: [string, number[]][] = [
    ['Morning', [6, 7, 8, 9]],
    ['Midday', [10, 11, 12, 13]],
    ['Afternoon', [14, 15, 16, 17]],
    ['Evening', [18, 19, 20, 21]],
  ];
  const presetOn = (hs: number[]) => cells.size === hs.length * 7 && hs.every(h => cells.has(`0-${h}`));
  const M = data.heatmap.orders;
  const max = Math.max(...M.flat());
  let peak = { d: 0, h: 0, v: 0 };
  M.forEach((row, d) => row.forEach((v, h) => { if (v > peak.v) peak = { d, h, v }; }));
  const cw = 22, ch = 26, left = 40, top = 22;
  const rect = (a: { d: number; h: number }, b: { d: number; h: number }) => {
    const s = new Set<string>();
    for (let d = Math.min(a.d, b.d); d <= Math.max(a.d, b.d); d++)
      for (let h = Math.min(a.h, b.h); h <= Math.max(a.h, b.h); h++) s.add(`${d}-${h}`);
    return s;
  };
  const live = drag && hover ? rect(drag, hover) : cells;
  const cellAt = (e: React.PointerEvent<SVGSVGElement>) => {
    const svg = e.currentTarget;
    const m = svg.getScreenCTM();
    if (!m) return null;
    const pt = new DOMPoint(e.clientX, e.clientY).matrixTransform(m.inverse());
    const h = Math.floor((pt.x - left) / cw), d = Math.floor((pt.y - top) / ch);
    return d >= 0 && d < 7 && h >= 0 && h < 24 ? { d, h } : null;
  };
  return (
    <Panel
      n={1}
      title="When does the shop get busy?"
      read={<>Rows are days, columns are hours. <b>Darker gold = more orders.</b> Click or drag over cells to pick a time window.</>}
      act={<>Plan staff and deliveries around the dark block; quiet early mornings are the time to restock.</>}
      takeaway={<>Peak is <b className="text-slate-900">{data.heatmap.days[peak.d]} {hourLabel(peak.h)}</b>. Drag across cells to pick a time window — chart 2 shows what sells in it.</>}
      right={
        <div className="flex shrink-0 items-center gap-2">
          {cells.size && playH === null ? <button onClick={() => setCells(new Set())} className="h-9 cursor-pointer rounded-lg px-3 text-sm text-slate-600 ring-1 ring-slate-200 transition-colors duration-200 hover:bg-slate-50">Clear</button> : null}
          <button onClick={play} className="flex h-9 cursor-pointer items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 text-sm font-semibold text-white transition-colors duration-200 hover:bg-slate-800">
            {playH !== null ? <Pause className="h-3.5 w-3.5" aria-hidden /> : <Play className="h-3.5 w-3.5" aria-hidden />}
            {playH !== null ? 'Pause' : 'Play the day'}
          </button>
        </div>
      }
    >
      <div className="mb-3 flex flex-wrap items-center gap-2">
        {presets.map(([label, hs]) => (
          <button key={label} onClick={() => { stop(); setCells(presetOn(hs) ? new Set() : hoursSet(hs)); }} aria-pressed={presetOn(hs)}
            className={`cursor-pointer rounded-lg px-3 py-1.5 text-sm transition-colors duration-200 ${presetOn(hs) ? 'bg-slate-900 text-white' : 'bg-white text-slate-700 ring-1 ring-slate-200 hover:ring-slate-300'}`} title={`${hourLabel(hs[0])}–${hourLabel(hs[hs.length - 1] + 1)}, every day`}>{label} <span className="opacity-60">{hourLabel(hs[0])}–{hourLabel(hs[hs.length - 1] + 1)}</span></button>
        ))}
        {playH !== null ? (
          <span className="ml-auto text-sm tabular-nums text-slate-600" aria-live="polite">Now <b className="font-semibold text-slate-900">{hourLabel(playH)}–{hourLabel((playH + 1) % 24)}</b>, watch chart 2</span>
        ) : null}
      </div>
      <div className="relative" data-tipbox onPointerLeave={hide}>
        <svg
          viewBox={`0 0 ${left + 24 * cw} ${top + 7 * ch + 4}`}
          className="w-full touch-none select-none"
          onPointerDown={e => { const c = cellAt(e); if (c) { stop(); (e.currentTarget as Element).setPointerCapture(e.pointerId); setDrag(c); setHover(c); } }}
          onPointerMove={e => {
            const c = cellAt(e);
            if (!c) return hide();
            if (drag) setHover(c);
            const v = M[c.d][c.h];
            show(e, [{ v: `${v.toLocaleString('en-IN')} orders` }, { v: `${data.heatmap.days[c.d]} ${hourLabel(c.h)}–${hourLabel((c.h + 1) % 24)}` }]);
          }}
          onPointerUp={e => {
            const c = cellAt(e) || hover;
            if (drag && c) {
              const s = rect(drag, c);
              // a single click on an already-picked lone cell clears it
              setCells(s.size === 1 && cells.size === 1 && cells.has([...s][0]) ? new Set() : s);
            }
            setDrag(null);
          }}
        >
          {Array.from({ length: 24 }, (_, h) => h % 3 === 0 ? (
            <text key={h} x={left + h * cw + cw / 2} y={14} textAnchor="middle" fontSize={9} fill={INK2}>{hourLabel(h)}</text>
          ) : null)}
          {M.map((row, d) => (
            <g key={d}>
              <text x={left - 6} y={top + d * ch + ch / 2 + 3} textAnchor="end" fontSize={10} fill={INK2}>{data.heatmap.days[d]}</text>
              {row.map((v, h) => {
                const on = live.has(`${d}-${h}`);
                return (
                  <rect
                    key={h}
                    x={left + h * cw + 1}
                    y={top + d * ch + 1}
                    width={cw - 2}
                    height={ch - 2}
                    rx={3}
                    fill={seq(v / max)}
                    stroke={on ? INK : 'none'}
                    strokeWidth={on ? 1.5 : 0}
                    style={{ cursor: 'crosshair' }}
                  />
                );
              })}
            </g>
          ))}
        </svg>
        <Tooltip tip={tip} />
      </div>
      <div className="mt-2 flex items-center gap-2 text-[10px] text-slate-500">
        <span>Fewer orders</span>
        <div className="h-2 w-32 rounded" style={{ background: `linear-gradient(90deg, ${SEQ[0]}, ${SEQ[SEQ.length - 1]})` }} />
        <span>More</span>
      </div>
      <DataTable head={['Day', ...Array.from({ length: 24 }, (_, h) => hourLabel(h))]} rows={M.map((r, d) => [data.heatmap.days[d], ...r])} />
    </Panel>
  );
}

/* ------------------------------------------------------------------ 2. department mix in the brushed window (linked to 1) */
function DeptMix({ data, cells, dept, setDept }: { data: Insights; cells: Set<string>; dept: string | null; setDept: (d: string | null) => void }) {
  const { tip, show, hide } = useTip();
  const ids = data.heatmap.deptIds;
  const rows = useMemo(() => {
    const all = new Array(ids.length).fill(0);
    const sel = new Array(ids.length).fill(0);
    data.heatmap.deptMix.forEach((dayRow, d) => dayRow.forEach((cell, h) => cell.forEach((v, i) => {
      all[i] += v;
      if (cells.has(`${d}-${h}`)) sel[i] += v;
    })));
    const ta = all.reduce((a, b) => a + b, 0), ts = sel.reduce((a, b) => a + b, 0) || 1;
    return ids.map((id, i) => ({ name: data.departments[id], all: all[i] / ta, sel: sel[i] / ts, diff: sel[i] / ts - all[i] / ta }))
      .filter(r => r.name !== 'missing' && r.name !== 'other')
      .sort((a, b) => (cells.size ? b.diff - a.diff : b.all - a.all));
  }, [data, cells, ids]);
  const W = 520, rowH = 20, left = 120, mid = left + (W - left) / 2;
  const maxAbs = Math.max(0.01, ...rows.map(r => Math.abs(r.diff)));
  const maxAll = Math.max(...rows.map(r => r.all));
  const brushed = cells.size > 0;
  return (
    <Panel
      n={2}
      title={brushed ? 'What sells more in that window?' : 'What people buy, by department'}
      read={brushed ? <><b style={{ color: DIV_HI }}>Red</b> = sells more in your window than usual, <b style={{ color: DIV_LO }}>blue</b> = sells less. Longer bar = bigger change.</> : <>Each bar is one department&apos;s share of all items sold. Pick hours in chart 1 to compare that window with the week.</>}
      act={<>Give the most shelf space and the front of the shop to the top 2–3 departments.</>}
      takeaway={brushed
        ? <>Bars show how much each department&apos;s share moves versus the whole week (percentage points). Click a bar to highlight it everywhere.</>
        : <>Share of all items sold. Pick hours in chart 1 to compare a time window against the week.</>}
    >
      <div className="relative" data-tipbox onPointerLeave={hide}>
        <svg viewBox={`0 0 ${W} ${rows.length * rowH + 10}`} className="w-full">
          {brushed ? <line x1={mid} x2={mid} y1={0} y2={rows.length * rowH} stroke={AXIS} /> : <line x1={left} x2={left} y1={0} y2={rows.length * rowH} stroke={AXIS} />}
          {rows.map((r, i) => {
            const y = i * rowH;
            const faded = dept && dept !== r.name;
            const w = brushed ? (Math.abs(r.diff) / maxAbs) * (W - mid - 30) : (r.all / maxAll) * (W - left - 50);
            const x = brushed ? (r.diff >= 0 ? mid : mid - w) : left;
            const fill = brushed ? (r.diff >= 0 ? DIV_HI : DIV_LO) : PRIMARY;
            return (
              <g key={r.name} opacity={faded ? 0.3 : 1} style={{ cursor: 'pointer' }} onClick={() => setDept(dept === r.name ? null : r.name)}
                onPointerMove={e => show(e, brushed
                  ? [{ v: `${r.diff >= 0 ? '+' : ''}${(r.diff * 100).toFixed(2)} pts` }, { v: title(r.name) }, { k: 'in window', v: pct(r.sel, 1) }, { k: 'all week', v: pct(r.all, 1) }]
                  : [{ v: pct(r.all, 1) }, { v: title(r.name) }])}>
                <rect x={0} y={y} width={W} height={rowH} fill="transparent" />
                <text x={left - 8} y={y + 14} textAnchor="end" fontSize={10.5} fill={INK}>{title(r.name)}</text>
                <rect x={x} y={y + 4} width={Math.max(w, 1)} height={12} rx={3} fill={fill} />
                {!brushed && i < 6 ? <text x={x + w + 5} y={y + 14} fontSize={10} fill={INK2}>{pct(r.all, 1)}</text> : null}
              </g>
            );
          })}
        </svg>
        <Tooltip tip={tip} />
      </div>
      {brushed ? (
        <div className="mt-1 flex gap-4 text-[10px] text-slate-500">
          <span className="flex items-center gap-1"><span className="h-2 w-3 rounded-sm" style={{ background: DIV_HI }} />Sells more in window</span>
          <span className="flex items-center gap-1"><span className="h-2 w-3 rounded-sm" style={{ background: DIV_LO }} />Sells less</span>
        </div>
      ) : null}
    </Panel>
  );
}

/* ------------------------------------------------------------------ 3. days between orders */
function DaysBetween({ data }: { data: Insights }) {
  const { tip, show, hide } = useTip();
  const H = data.daysBetween;
  const max = Math.max(...H);
  const W = 520, Ht = 180, left = 34, bottom = 22, bw = (W - left) / H.length;
  const total = H.reduce((a, b) => a + b, 0);
  const weekly = H[7] / total;
  return (
    <Panel n={3} read={<>Each bar = number of orders placed that many days after the customer&apos;s previous order. Tall bars = common gaps.</>} act={<>Expect most regulars back within a week; a customer missing for 2+ weeks is worth a reminder.</>} title="How often do customers come back?" takeaway={<>Clear spikes at <b className="text-slate-900">7 days</b> (weekly raashan) and <b className="text-slate-900">30 days</b> (monthly stock-up — the data caps gaps at 30).</>}>
      <div className="relative" data-tipbox onPointerLeave={hide}>
        <svg viewBox={`0 0 ${W} ${Ht}`} className="w-full">
          {[0.25, 0.5, 0.75, 1].map(t => (
            <g key={t}>
              <line x1={left} x2={W} y1={(Ht - bottom) * (1 - t)} y2={(Ht - bottom) * (1 - t)} stroke={GRID} />
              <text x={left - 4} y={(Ht - bottom) * (1 - t) + 3} textAnchor="end" fontSize={9} fill={INK2}>{fmt(Math.round(max * t))}</text>
            </g>
          ))}
          {H.map((v, i) => {
            const h = (v / max) * (Ht - bottom - 4);
            const hot = i === 7 || i === 30;
            return (
              <g key={i} onPointerMove={e => show(e, [{ v: `${v.toLocaleString('en-IN')} orders` }, { v: i === 30 ? '30+ days later' : `${i} day${i === 1 ? '' : 's'} later` }])}>
                <rect x={left + i * bw} y={0} width={bw} height={Ht - bottom} fill="transparent" />
                <path d={`M${left + i * bw + 1},${Ht - bottom} v${-(h - 3)} q0,-3 3,-3 h${bw - 8} q3,0 3,3 v${h - 3} z`} fill={hot ? PRIMARY : SEQ[3]} />
                {i % 5 === 0 || hot ? <text x={left + i * bw + bw / 2} y={Ht - 8} textAnchor="middle" fontSize={9} fill={INK2}>{i === 30 ? '30+' : i}</text> : null}
              </g>
            );
          })}
          <line x1={left} x2={W} y1={Ht - bottom} y2={Ht - bottom} stroke={AXIS} />
        </svg>
        <Tooltip tip={tip} />
      </div>
      <p className="mt-1 text-[11px] text-slate-500">{pct(weekly, 1)} of repeat orders land exactly one week later — a reminder on day 6 is the cheapest repeat sale.</p>
    </Panel>
  );
}

/* ------------------------------------------------------------------ 4. sunburst: department → aisle, coloured by reorder rate */
function Sunburst({ data, dept, setDept }: { data: Insights; dept: string | null; setDept: (d: string | null) => void }) {
  const { tip, show, hide } = useTip();
  const total = data.hierarchy.reduce((a, d) => a + d.value, 0);
  const allR = data.hierarchy.flatMap(d => d.children.map(c => c.reorder));
  const lo = Math.min(...allR), hi = Math.max(...allR);
  const t = (v: number) => (v - lo) / (hi - lo || 1);
  const cx = 190, cy = 190;
  let a = 0;
  const shapes: React.ReactNode[] = [];
  data.hierarchy.forEach(d => {
    const a0 = a, a1 = a + (d.value / total) * Math.PI * 2;
    const faded = dept && dept !== d.name;
    shapes.push(
      <path key={d.name} d={arc(cx, cy, 58, 112, a0 + 0.004, a1 - 0.004)} fill={seq(t(d.reorder))} opacity={faded ? 0.25 : 1} stroke="#fff" strokeWidth={2}
        style={{ cursor: 'pointer' }} onClick={() => setDept(dept === d.name ? null : d.name)}
        onPointerMove={e => show(e, [{ v: title(d.name) }, { k: 'of items sold', v: pct(d.value / total, 1) }, { k: 'bought again', v: pct(d.reorder) }])} />,
    );
    let b = a0;
    d.children.forEach(c => {
      const b1 = b + (c.value / total) * Math.PI * 2;
      if (b1 - b > 0.004)
        shapes.push(
          <path key={`${d.name}/${c.name}`} d={arc(cx, cy, 114, 178, b, b1)} fill={seq(t(c.reorder))} opacity={faded ? 0.25 : 1} stroke="#fff" strokeWidth={1}
            onPointerMove={e => show(e, [{ v: title(c.name) }, { k: 'in', v: title(d.name) }, { k: 'bought again', v: pct(c.reorder) }, { k: 'top', v: c.top.slice(0, 2).join(', ') }])} />,
        );
      b = b1;
    });
    if (a1 - a0 > 0.28) {
      const m = (a0 + a1) / 2;
      shapes.push(<text key={`l-${d.name}`} x={cx + 85 * Math.sin(m)} y={cy - 85 * Math.cos(m) + 3} textAnchor="middle" fontSize={9.5} fontWeight={700} fill={t(d.reorder) > 0.55 ? '#fff' : INK} pointerEvents="none">{title(d.name).slice(0, 11)}</text>);
    }
    a = a1;
  });
  const sel = data.hierarchy.find(d => d.name === dept);
  const best = [...data.hierarchy.flatMap(d => d.children)].sort((x, y) => y.reorder - x.reorder)[0];
  return (
    <Panel n={4} read={<>Inner ring = department, outer ring = aisle inside it. Slice size = items sold, <b>darker = bought again more often</b>.</>} act={<>Dark slices are habit shelves: keep them stocked and easy to reach.</>} title="Which shelves are daily needs?" takeaway={<>Inner ring = department, outer = aisle; darker = bought again more often. Top repeat shelf: <b className="text-slate-900">{title(best.name)}</b> ({pct(best.reorder)}). Click a department.</>}>
      <div className="relative flex flex-col items-center gap-4 sm:flex-row" data-tipbox onPointerLeave={hide}>
        <svg viewBox="0 0 380 380" className="w-full max-w-[340px]">
          {shapes}
          <text x={cx} y={cy - 4} textAnchor="middle" fontSize={11} fontWeight={800} fill={INK}>{sel ? title(sel.name) : 'All items'}</text>
          <text x={cx} y={cy + 12} textAnchor="middle" fontSize={10} fill={INK2}>{sel ? `${pct(sel.reorder)} repeat` : `${pct(data.kpis.reorderRate)} repeat`}</text>
        </svg>
        <div className="w-full text-[11px]">
          <div className="mb-2 flex items-center gap-2 text-[10px] text-slate-500">
            <span>{pct(lo)} repeat</span>
            <div className="h-2 flex-1 rounded" style={{ background: `linear-gradient(90deg, ${SEQ[0]}, ${SEQ[SEQ.length - 1]})` }} />
            <span>{pct(hi)}</span>
          </div>
          {(sel ? [...sel.children].sort((x, y) => y.value - x.value).slice(0, 8) : data.hierarchy.slice(0, 8)).map(x => (
            <div key={x.name} className="flex items-center justify-between border-b border-slate-100 py-1">
              <span className="font-bold text-slate-700">{title(x.name)}</span>
              <span className="tabular-nums text-slate-500">{pct(x.value / total, 1)} · {pct(x.reorder)} again</span>
            </div>
          ))}
        </div>
        <Tooltip tip={tip} />
      </div>
    </Panel>
  );
}

/* ------------------------------------------------------------------ 5. product quadrant */
function Quadrant({ data, dept }: { data: Insights; dept: string | null }) {
  const { tip, show, hide } = useTip();
  const P = data.quadrant;
  const W = 560, H = 340, l = 44, b = 30, r = 12, tp = 26;
  const lx = (v: number) => Math.log10(v);
  const x0 = lx(Math.min(...P.map(p => p.orders))), x1 = lx(Math.max(...P.map(p => p.orders)));
  const y0 = Math.min(...P.map(p => p.reorder)) - 0.07, y1 = Math.max(...P.map(p => p.reorder)) + 0.02;
  const X = (v: number) => l + ((lx(v) - x0) / (x1 - x0)) * (W - l - r);
  const Y = (v: number) => tp + (1 - (v - y0) / (y1 - y0)) * (H - tp - b);
  const med = (a: number[]) => [...a].sort((p, q) => p - q)[Math.floor(a.length / 2)];
  const mo = med(P.map(p => p.orders)), mr = med(P.map(p => p.reorder));
  const labelled = new Set([...P].sort((a, c) => c.orders - a.orders).slice(0, 1).map(p => p.id).concat([...P].sort((a, c) => c.reorder - a.reorder).slice(0, 1).map(p => p.id), [...P].sort((a, c) => a.reorder - c.reorder).slice(0, 2).map(p => p.id)));
  const ticks = [1e4, 3e4, 1e5, 3e5].filter(v => lx(v) >= x0 && lx(v) <= x1);
  return (
    <Panel n={5} read={<>Each dot is a product. Further right = sold more often; higher = more people buy it again.</>} act={<>Top-right = never let these run out. Bottom-left = order in small quantity only.</>} title="Staples, favourites and one-time buys" takeaway={<>Top 400 products. Right = sells a lot, up = bought again. Top-right are staples never to run out of; bottom-left are the slow, one-off items.</>}>
      <div className="relative" data-tipbox onPointerLeave={hide}>
        <svg viewBox={`0 0 ${W} ${H}`} className="w-full">
          {[0.5, 0.6, 0.7, 0.8].filter(v => v > y0 && v < y1).map(v => (
            <g key={v}><line x1={l} x2={W - r} y1={Y(v)} y2={Y(v)} stroke={GRID} /><text x={l - 5} y={Y(v) + 3} textAnchor="end" fontSize={9} fill={INK2}>{pct(v)}</text></g>
          ))}
          {ticks.map(v => <text key={v} x={X(v)} y={H - 12} textAnchor="middle" fontSize={9} fill={INK2}>{fmt(v)}</text>)}
          <text x={W - r} y={H - 1} textAnchor="end" fontSize={9} fill={INK2}>Times ordered (log scale) →</text>
          <line x1={X(mo)} x2={X(mo)} y1={tp} y2={H - b} stroke={INK2} strokeWidth={1.5} strokeDasharray="6 4" />
          <line x1={l} x2={W - r} y1={Y(mr)} y2={Y(mr)} stroke={INK2} strokeWidth={1.5} strokeDasharray="6 4" />
          <text x={W - r - 2} y={tp - 12} textAnchor="end" fontSize={10} fontWeight={800} fill={INK2}>↗ Staples</text>
          <text x={l + 4} y={tp - 12} fontSize={10} fontWeight={800} fill={INK2}>↖ Loyal niche</text>
          <text x={W - r - 2} y={H - b - 6} textAnchor="end" fontSize={10} fontWeight={800} fill={INK2} stroke="#fff" strokeWidth={3} paintOrder="stroke">Popular, rarely repeated ↘</text>
          <text x={X(mo) + 6} y={H - b - 6} fontSize={10} fontWeight={800} fill={INK2} stroke="#fff" strokeWidth={3} paintOrder="stroke">← One-time buys</text>
          {P.map(p => {
            const on = dept ? p.dept === dept : true;
            return (
              <g key={p.id} onPointerMove={e => show(e, [{ v: p.name }, { k: 'orders', v: p.orders.toLocaleString('en-IN') }, { k: 'bought again', v: pct(p.reorder) }, { k: 'dept', v: title(p.dept) }])}>
                <circle cx={X(p.orders)} cy={Y(p.reorder)} r={12} fill="transparent" />
                <circle cx={X(p.orders)} cy={Y(p.reorder)} r={on && dept ? 5 : 4} fill={on ? PRIMARY : MUTED} fillOpacity={on ? 0.85 : 0.5} stroke="#fff" strokeWidth={dept && on ? 2 : 1} />
              </g>
            );
          })}
          {P.filter(p => labelled.has(p.id)).map(p => (
            <text key={`t${p.id}`} x={X(p.orders) > W / 2 ? X(p.orders) - 6 : X(p.orders) + 6} y={Y(p.reorder) - 7} textAnchor={X(p.orders) > W / 2 ? 'end' : 'start'} fontSize={9.5} fontWeight={700} fill={INK} stroke="#fff" strokeWidth={3} paintOrder="stroke">{p.name.length > 22 ? `${p.name.slice(0, 21)}…` : p.name}</text>
          ))}
        </svg>
        <Tooltip tip={tip} />
      </div>
      <DataTable head={['Product', 'Department', 'Orders', 'Bought again']} rows={P.slice(0, 60).map(p => [p.name, title(p.dept), p.orders, pct(p.reorder)])} />
    </Panel>
  );
}

/* ------------------------------------------------------------------ 6. what goes into the cart first (bump chart) */
function CartOrder({ data }: { data: Insights }) {
  const { tip, show, hide } = useTip();
  const S = data.cartOrder.series;
  const pos = data.cartOrder.positions;
  const ranks = pos.map((_, i) => [...S].sort((a, b) => b.share[i] - a.share[i]).map(s => s.dept));
  const W = 560, H = 260, l = 26, rr = 110, tp = 16;
  const X = (i: number) => l + (i / (pos.length - 1)) * (W - l - rr);
  const Y = (rank: number) => tp + rank * ((H - tp - 26) / (S.length - 1));
  const first = ranks[0][1];
  return (
    <Panel n={6} read={<>Each line is a department. Its height shows its rank (1 = top) at each position in the cart, from the 1st item picked to the 10th.</>} act={<>Departments picked first should be visible from the door; impulse items belong near the counter.</>} title="What goes into the cart first?" takeaway={<>Rank of each department at cart position 1–10. Produce leads; <b className="text-slate-900">{title(first)}</b> is the next thing people reach for — keep it near the counter.</>}>
      <div className="relative" data-tipbox onPointerLeave={hide}>
        <svg viewBox={`0 0 ${W} ${H}`} className="w-full">
          {pos.map((p, i) => <text key={p} x={X(i)} y={H - 6} textAnchor="middle" fontSize={9} fill={INK2}>{p === 1 ? '1st' : p}</text>)}
          {S.map((s, si) => {
            const pts = pos.map((_, i) => [X(i), Y(ranks[i].indexOf(s.dept))]);
            return (
              <g key={s.dept}>
                <polyline points={pts.map(p => p.join(',')).join(' ')} fill="none" stroke={SERIES[si]} strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
                {pts.map(([x, y], i) => (
                  <g key={i} onPointerMove={e => show(e, [{ v: pct(s.share[i], 1), c: SERIES[si] }, { v: title(s.dept) }, { k: 'cart position', v: `${pos[i]}` }])}>
                    <circle cx={x} cy={y} r={12} fill="transparent" />
                    <circle cx={x} cy={y} r={4} fill={SERIES[si]} stroke="#fff" strokeWidth={2} />
                  </g>
                ))}
                <text x={X(pos.length - 1) + 10} y={pts[pts.length - 1][1] + 3} fontSize={10} fill={INK}>{title(s.dept)}</text>
              </g>
            );
          })}
        </svg>
        <Tooltip tip={tip} />
      </div>
    </Panel>
  );
}

/* ------------------------------------------------------------------ 7. bought-together network */
function Network({ data, dept }: { data: Insights; dept: string | null }) {
  const { tip, show, hide } = useTip();
  const [focus, setFocus] = useState<string | null>(null);
  const { nodes, links } = data.network;
  const W = 1000, H = 520, pad = 40;
  const xs = nodes.map(n => n.x), ys = nodes.map(n => n.y);
  const [ax, bx, ay, by] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  const X = (v: number) => pad + ((v - ax) / (bx - ax || 1)) * (W - pad * 2);
  const Y = (v: number) => pad + ((v - ay) / (by - ay || 1)) * (H - pad * 2);
  const byId = Object.fromEntries(nodes.map(n => [n.id, n]));
  const maxO = Math.max(...nodes.map(n => n.orders));
  const R = (o: number) => 4 + Math.sqrt(o / maxO) * 12;
  // colour the three largest communities; the rest fold into grey
  const sizes: Record<number, number> = {};
  nodes.forEach(n => { sizes[n.group] = (sizes[n.group] || 0) + 1; });
  const bigGroups = Object.entries(sizes).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([g]) => +g);
  const gColor = (g: number) => (bigGroups.indexOf(g) >= 0 ? SERIES[bigGroups.indexOf(g)] : MUTED);
  const neighbours = new Set<string>();
  if (focus) links.forEach(l => { if (l.source === focus) neighbours.add(l.target); if (l.target === focus) neighbours.add(l.source); });
  const maxLift = Math.max(...links.map(l => l.lift));
  const active = (n: string) => (focus ? n === focus || neighbours.has(n) : dept ? byId[n].dept === dept : true);
  const labelled = new Set(bigGroups.flatMap(g => nodes.filter(n => n.group === g).sort((a, b) => b.orders - a.orders).slice(0, 3).map(n => n.id)));
  // name a community after its best-selling member, which is what a shopkeeper recognises
  const groupName = (g: number) => {
    const top = nodes.filter(n => n.group === g).sort((a, b) => b.orders - a.orders)[0];
    return `${top.id.length > 22 ? `${top.id.slice(0, 21)}…` : top.id} group`;
  };
  return (
    <Panel wide n={7} read={<>Dot = product (bigger = more orders). A line joins two products often bought together; thicker = stronger link. Same colour = same group. Hover a dot.</>} act={<>Keep each colour group in one area of the shop, so shoppers find the partner item right away.</>} title="What do people buy together?" takeaway={<>Each dot is a top product; a line means two items land in the same basket far more often than chance (line weight = lift). Colours are communities the algorithm found. Hover a product to see its partners.</>}
      right={<div className="flex flex-wrap justify-end gap-3 text-[10px] text-slate-500">{bigGroups.map(g => <span key={g} className="flex items-center gap-1"><span className="h-2 w-2 rounded-full" style={{ background: gColor(g) }} />{groupName(g)}</span>)}<span className="flex items-center gap-1"><span className="h-2 w-2 rounded-full" style={{ background: MUTED }} />Other</span></div>}>
      <div className="relative" data-tipbox onPointerLeave={() => { hide(); setFocus(null); }}>
        <svg viewBox={`0 0 ${W} ${H}`} className="w-full">
          {links.map((l, i) => {
            const on = focus ? l.source === focus || l.target === focus : true;
            return <line key={i} x1={X(byId[l.source].x)} y1={Y(byId[l.source].y)} x2={X(byId[l.target].x)} y2={Y(byId[l.target].y)} stroke={on && focus ? INK2 : AXIS} strokeOpacity={on ? (focus ? 0.9 : 0.45) : 0.08} strokeWidth={0.6 + (l.lift / maxLift) * 2.4} />;
          })}
          {nodes.map(n => {
            const on = active(n.id);
            return (
              <g key={n.id} style={{ cursor: 'pointer' }}
                onPointerEnter={() => setFocus(n.id)}
                onPointerMove={e => {
                  const partners = links.filter(l => l.source === n.id || l.target === n.id).sort((a, b) => b.lift - a.lift).slice(0, 4)
                    .map(l => ({ k: `× ${l.lift.toFixed(1)} lift`, v: l.source === n.id ? l.target : l.source }));
                  show(e, [{ v: n.id }, { k: 'orders', v: n.orders.toLocaleString('en-IN') }, ...partners]);
                }}>
                <circle cx={X(n.x)} cy={Y(n.y)} r={Math.max(R(n.orders), 12)} fill="transparent" />
                <circle cx={X(n.x)} cy={Y(n.y)} r={R(n.orders)} fill={gColor(n.group)} opacity={on ? 1 : 0.18} stroke="#fff" strokeWidth={2} />
              </g>
            );
          })}
          {nodes.filter(n => (focus ? n.id === focus || neighbours.has(n.id) : labelled.has(n.id))).map(n => (
            <text key={`t${n.id}`} x={X(n.x)} y={Y(n.y) - R(n.orders) - 4} textAnchor="middle" fontSize={9.5} fontWeight={700} fill={INK} stroke="#fff" strokeWidth={3} paintOrder="stroke" pointerEvents="none">
              {n.id.length > 24 ? `${n.id.slice(0, 23)}…` : n.id}
            </text>
          ))}
        </svg>
        <Tooltip tip={tip} />
      </div>
    </Panel>
  );
}

/* ------------------------------------------------------------------ 8. association rules explorer */
function Rules({ data, dept }: { data: Insights; dept: string | null }) {
  const { tip, show, hide } = useTip();
  const [minLift, setMinLift] = useState(1.5);
  const all = data.rules;
  const R = all.filter(r => r.lift >= minLift && (!dept || r.deptA === dept || r.deptB === dept));
  const W = 560, H = 260, l = 44, b = 30, rr = 12, tp = 10;
  const sx = all.map(r => Math.log10(r.support));
  const [x0, x1] = [Math.min(...sx), Math.max(...sx)];
  const cmax = Math.max(...all.map(r => r.confidence));
  const X = (s: number) => l + ((Math.log10(s) - x0) / (x1 - x0 || 1)) * (W - l - rr);
  const Y = (c: number) => tp + (1 - c / cmax) * (H - tp - b);
  const maxLift = Math.max(...all.map(r => r.lift));
  const top = [...R].sort((a, c) => c.lift - a.lift).slice(0, 8);
  return (
    <Panel wide n={8} read={<><b>Support</b> = how common the pair is. <b>Confidence</b> = of people who buy A, the share who also buy B. <b>Lift</b> = how many times more than chance (above 1 = real link).</>} act={<>Turn high-lift rules into combo offers: &quot;Buy A, get B at 10% off&quot;.</>} title={`"If they buy A, they also buy B" — ${R.length} rules`} takeaway={<>From 6 lakh sampled baskets (Apriori-style support, confidence, lift). Bigger dot = stronger lift. Use the slider to keep only strong rules{dept ? <> involving <b className="text-slate-900">{title(dept)}</b></> : null}.</>}
      right={<label className="flex items-center gap-2 text-[11px] font-bold text-slate-600">Min lift {minLift.toFixed(1)}<input type="range" min={1} max={Math.max(2, Math.floor(maxLift))} step={0.1} value={minLift} onChange={e => setMinLift(+e.target.value)} className="accent-emerald-600" /></label>}>
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-5">
        <div className="relative lg:col-span-3" data-tipbox onPointerLeave={hide}>
          <svg viewBox={`0 0 ${W} ${H}`} className="w-full">
            {[0.1, 0.2, 0.3, 0.4, 0.5].filter(v => v < cmax).map(v => <g key={v}><line x1={l} x2={W - rr} y1={Y(v)} y2={Y(v)} stroke={GRID} /><text x={l - 5} y={Y(v) + 3} textAnchor="end" fontSize={9} fill={INK2}>{pct(v)}</text></g>)}
            <text x={l} y={H - 4} fontSize={9} fill={INK2}>← rare pair</text>
            <text x={W - rr} y={H - 4} textAnchor="end" fontSize={9} fill={INK2}>common pair (support, log) →</text>
            <text x={l - 34} y={tp + 4} fontSize={9} fill={INK2} transform={`rotate(-90 ${l - 34} ${tp + 4})`} textAnchor="end">confidence</text>
            {R.map((r, i) => (
              <g key={i} onPointerMove={e => show(e, [{ v: `${r.b}` }, { k: 'when basket has', v: r.a }, { k: 'confidence', v: pct(r.confidence, 1) }, { k: 'lift', v: `× ${r.lift.toFixed(2)}` }, { k: 'support', v: pct(r.support, 2) }])}>
                <circle cx={X(r.support)} cy={Y(r.confidence)} r={12} fill="transparent" />
                <circle cx={X(r.support)} cy={Y(r.confidence)} r={3 + (r.lift / maxLift) * 7} fill={PRIMARY} fillOpacity={0.55} stroke="#fff" strokeWidth={1} />
              </g>
            ))}
          </svg>
          <Tooltip tip={tip} />
        </div>
        <div className="lg:col-span-2">
          <div className="mb-1 text-[11px] font-bold text-slate-500">Strongest rules</div>
          <ol className="space-y-1.5 text-[11px]">
            {top.map((r, i) => (
              <li key={i} className="rounded-lg bg-slate-50 px-2.5 py-1.5">
                <div className="text-slate-500">If <span className="font-bold text-slate-800">{r.a}</span></div>
                <div className="text-slate-500">→ <span className="font-bold text-slate-800">{r.b}</span> <span className="tabular-nums">· {pct(r.confidence)} · ×{r.lift.toFixed(1)}</span></div>
              </li>
            ))}
            {!top.length ? <li className="text-slate-400">No rules at this lift.</li> : null}
          </ol>
        </div>
      </div>
    </Panel>
  );
}

/* ------------------------------------------------------------------ 9. customer segments (small multiples) */
function Segments({ data }: { data: Insights }) {
  const { profiles, points, explained } = data.segments;
  const xs = points.map(p => p.x), ys = points.map(p => p.y);
  const q = (a: number[], t: number) => [...a].sort((p, c) => p - c)[Math.floor(a.length * t)];
  const [x0, x1, y0, y1] = [q(xs, 0.01), q(xs, 0.99), q(ys, 0.01), q(ys, 0.99)];
  const S = 150;
  const X = (v: number) => 6 + ((Math.min(Math.max(v, x0), x1) - x0) / (x1 - x0)) * (S - 12);
  const Y = (v: number) => 6 + (1 - (Math.min(Math.max(v, y0), y1) - y0) / (y1 - y0)) * (S - 12);
  const total = profiles.reduce((a, p) => a + p.customers, 0);
  return (
    <Panel wide n={9} read={<>Every dot is a customer placed on a 2-D map so similar shoppers sit close. Each card lights up one segment and lists its average habits.</>} act={<>Treat each type differently: loyalty points for regulars, bulk offers for stock-up shoppers, reminders for occasional ones.</>} title="Who are the customers?" takeaway={<>K-means on 2 lakh customers (orders, basket size, gap between visits, repeat habit, variety). Each panel highlights one segment on the same 2-D map (PCA, {pct(explained[0] + explained[1])} of variation).</>}>
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {profiles.map(p => (
          <div key={p.seg} className="rounded-xl bg-slate-50 p-3">
            <svg viewBox={`0 0 ${S} ${S}`} className="w-full rounded-lg bg-white">
              {points.filter(pt => pt.seg !== p.seg).map((pt, i) => <circle key={i} cx={X(pt.x)} cy={Y(pt.y)} r={1.4} fill={MUTED} />)}
              {points.filter(pt => pt.seg === p.seg).map((pt, i) => <circle key={`s${i}`} cx={X(pt.x)} cy={Y(pt.y)} r={1.8} fill={PRIMARY} />)}
            </svg>
            <div className="mt-2 text-[12px] font-black text-slate-900">{p.name}</div>
            <div className="text-[11px] text-slate-500">{pct(p.customers / total)} of customers</div>
            <dl className="mt-2 grid grid-cols-2 gap-x-2 gap-y-0.5 text-[11px] tabular-nums">
              <dt className="text-slate-500">Orders</dt><dd className="text-right font-bold text-slate-800">{p.orders}</dd>
              <dt className="text-slate-500">Basket</dt><dd className="text-right font-bold text-slate-800">{p.basket} items</dd>
              <dt className="text-slate-500">Comes every</dt><dd className="text-right font-bold text-slate-800">{p.gap} days</dd>
              <dt className="text-slate-500">Buys again</dt><dd className="text-right font-bold text-slate-800">{pct(p.reorder)}</dd>
            </dl>
          </div>
        ))}
      </div>
    </Panel>
  );
}

/* ------------------------------------------------------------------ 10. reorder model + SHAP beeswarm */
function Shap({ data }: { data: Insights }) {
  const { tip, show, hide } = useTip();
  const m = data.model;
  const F = m.features.slice(0, 8);
  const all = F.flatMap(f => f.shap);
  const lim = Math.max(Math.abs(Math.min(...all)), Math.abs(Math.max(...all)));
  const W = 1000, rowH = 30, l = 230, rr = 16;
  const H = F.length * rowH + 30;
  const X = (v: number) => l + ((v + lim) / (2 * lim)) * (W - l - rr);
  const jitter = (i: number) => (((i * 9301 + 49297) % 233280) / 233280 - 0.5) * (rowH - 10);
  return (
    <Panel wide n={10} read={<>One row per input. Each dot is one customer–product pair: <b>right of centre pushes towards &quot;will buy again&quot;</b>, left pushes away. Colour shows if that input was low (blue) or high (red).</>} act={<>Use the prediction as a &quot;due soon&quot; list: remind the customer and keep that item in stock.</>} title="Will they buy this item again? (explainable ML)" takeaway={<>LightGBM trained on {fmt(m.rows)} customer–product pairs predicts whether an item shows up in the customer&apos;s next order. SHAP shows why: dots right of the centre push the prediction towards &quot;yes&quot;.</>}>
      <div className="mb-4 grid grid-cols-3 gap-3 sm:max-w-md">
        {[{ k: 'ROC-AUC', v: m.auc.toFixed(3) }, { k: `Precision @ ${m.threshold}`, v: pct(m.precision) }, { k: 'Recall', v: pct(m.recall) }].map(t => (
          <div key={t.k} className="rounded-xl bg-slate-50 px-3 py-2"><div className="text-[11px] text-slate-500">{t.k}</div><div className="text-lg font-black text-slate-900">{t.v}</div></div>
        ))}
      </div>
      <div className="relative" data-tipbox onPointerLeave={hide}>
        <svg viewBox={`0 0 ${W} ${H}`} className="w-full">
          <line x1={X(0)} x2={X(0)} y1={0} y2={H - 24} stroke={AXIS} />
          <text x={X(-lim)} y={H - 6} fontSize={9} fill={INK2}>← pushes to &quot;no&quot;</text>
          <text x={X(lim)} y={H - 6} textAnchor="end" fontSize={9} fill={INK2}>pushes to &quot;yes&quot; →</text>
          {F.map((f, fi) => {
            const cy = fi * rowH + rowH / 2;
            return (
              <g key={f.key}>
                {fi % 2 === 0 ? <rect x={0} y={fi * rowH} width={W} height={rowH} fill="#fafafa" /> : null}
                <text x={l - 10} y={cy + 3} textAnchor="end" fontSize={10.5} fill={INK}>{f.label}</text>
                {f.shap.map((s, i) => i % 2 === 0 ? (
                  <circle key={i} cx={X(s)} cy={cy + jitter(i + fi * 997)} r={2.6} fill={diverge(f.value[i])} fillOpacity={0.85}
                    onPointerMove={e => show(e, [{ v: `${s >= 0 ? '+' : ''}${s.toFixed(2)} log-odds` }, { v: f.label }, { k: 'feature value', v: f.value[i] > 0.66 ? 'high' : f.value[i] < 0.33 ? 'low' : 'medium' }])} />
                ) : null)}
              </g>
            );
          })}
        </svg>
        <Tooltip tip={tip} />
      </div>
      <div className="mt-2 flex items-center gap-2 text-[10px] text-slate-500">
        <span>Low feature value</span>
        <div className="h-2 w-32 rounded" style={{ background: `linear-gradient(90deg, ${DIV_LO}, ${DIV_MID}, ${DIV_HI})` }} />
        <span>High</span>
        <span className="ml-3">Positive rate in data: {pct(m.positiveRate, 1)}</span>
      </div>
      <DataTable head={['Feature', 'Mean |SHAP|']} rows={m.features.map(f => [f.label, f.importance.toFixed(3)])} />
    </Panel>
  );
}
