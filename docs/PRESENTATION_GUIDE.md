# KiranaLens: presentation guide

Evaluation: 14 Dec 2026, 11:00 AM · about 10–12 minutes plus questions

---

## 1. Problem statement (yaad kar lo, ek line mein)

> **Ek kirana dukaan wala roz stock, timing aur offers ke faisle andaaze se leta hai, kyunki uske paas apne bills ka data dekhne ka koi tool nahi hai. KiranaLens 34 lakh asli grocery orders ko analyse karke chaar sawaalon ke jawab deta hai, aur woh jawab usi POS app (kiranaOS) mein dikhata hai jo dukaan wala roz chalata hai.**

The four questions. Har sawaal ek business decision se juda hai:

| # | Question | Decision it drives | Technique |
|---|----------|--------------------|-----------|
| Q1 | When does the shop get busy, and what sells then? | Staffing, restock timing | Day × hour heatmap, linked brushing |
| Q2 | What do people buy together? | Shelf placement, combo offers | Apriori rules (support / confidence / lift), network communities |
| Q3 | Who are my customers? | Whom to reward, whom to win back | K-means (k = 4) + PCA map |
| Q4 | Will this customer buy this item again? | Reminders, stock planning | LightGBM classifier + SHAP explanation |

**Why it matters:** India mein lakhon kirana stores hain, aur lagbhag koi bhi apne billing data ka use nahi karta. Big chains like DMart and BigBasket use analytics; a kirana does not.

**Why Instacart data:** There is no public Indian kirana transaction dataset. Instacart has the same shape as a kirana bill: who bought, when, which items, and whether it was a repeat. It is big (3.2 crore rows) and widely used in research.

---

## 2. Evaluation se pehle (13 Dec ki raat ko, ek baar)

1. Laptop charge karo. Wi-Fi ke bina bhi demo chalega, kyunki saara data local hai.
2. Terminal mein database chalao (agar band ho):
   ```bash
   npx prisma dev --name kirana
   ```
3. Dusre terminal mein app chalao:
   ```bash
   cd "/Volumes/DEVESH/dva project/kiranaOS" && rm -rf .next && npm run dev
   ```
4. Browser mein `http://localhost:3000` kholo, demo admin se login karo (password `data/dev-admin.env` mein hai).
5. Ye tabs pehle se khol ke rakho:
   - `http://localhost:3000/reports?tab=basket` (main DVA demo)
   - `http://localhost:3000/dashboard`
   - `docs/KiranaLens_DVA_Presentation.pptx`
6. Browser zoom 100% rakho. Projector chhota ho to 90%.
7. **Backup:** App na chale to `public/insights/*.png` aur `docs/figures/` mein har chart ki image hai. PPT mein bhi saare charts hain.

---

## 3. Presentation ka flow (~11 minute)

| Time | Slide | Kya bolna hai (short) |
|------|-------|-----------------------|
| 0:00 | 1 · Title | "KiranaLens: 34 lakh asli grocery orders se kirana dukaan kya seekh sakti hai." |
| 0:30 | 2 · Problem | Problem statement bolo. Chaar sawaal, chaar decisions. |
| 1:30 | 3 · Dataset | 34.2 L orders, 2.06 L customers, 3.38 Cr items, 49,688 products. Instacart kyun, aur uski limits. |
| 2:30 | 4 · Pipeline | 700 MB raw CSVs → Python (pandas, ~35 s) → models → 0.45 MB JSON → React SVG charts. "Bhaari calculation ek baar offline hoti hai, browser sirf chart banata hai." |
| 3:30 | 5–6 · Q1 | Peak Monday 10 AM; Sun + Mon = 35% orders. 7 din pe spike = weekly raashan. |
| 4:45 | 7–9 · Q2 | Produce 29%, dairy 17%, milk 78% baar dobara khareeda jaata hai. Network: 3 communities. Rule: frozen blueberries → strawberries, lift 24×. |
| 6:15 | 10 · Q3 | 4 segments: Loyal regulars, Steady weekly, Big-basket stock-up, Occasional/lapsing. Har ek ke liye alag action. |
| 7:00 | 11 · Q4 | LightGBM, ROC-AUC 0.833 on unseen customers. SHAP: sabse bada factor recency ("kitne orders pehle khareeda tha"). |
| 7:45 | 12 · Actions | Har finding → kiranaOS mein ek action. |
| 8:15 | 13 · Limits | Honest raho: US data, no prices, no dates, 30-day cap. |
| 8:45 | **Live demo** | Neeche ka script. |
| 11:00 | 14 · Thank you | Questions. |

---

## 4. Live demo script (2–3 minute, ye exact clicks karo)

Kholo `localhost:3000/reports?tab=basket`.

1. **Top card dikhao.** "Ye wahi problem statement hai. Upar pipeline ke 4 steps aur dataset ke numbers."
2. **Part cards** (Part 1–4) dikhao: "Analysis 4 sawaalon ki kahani hai." Part 1 pe click karo.
3. **Chart 1, heatmap:** mouse se **raat 8 baje se 12 baje** tak cells drag karo.
   → "Chart 2 turant badal gaya. Raat ko produce aur baby items badhte hain, snacks ghatte hain." *Ye linked brushing hai, DVA ka core concept.*
4. **Department chip** pe click karo (e.g. *Dairy eggs*): "Ek click se paanch charts mein ye department highlight ho gaya." Phir *All* dabao.
5. **Chart 3:** 7-day spike pe hover karo: "10% repeat orders theek ek hafte baad. Isliye day-6 reminder sabse sasta repeat sale hai."
6. **Chart 7, network:** kisi product (e.g. *Organic Hass Avocado*) pe hover karo: "Iske partners aur unka lift dikh raha hai."
7. **Chart 8, rules:** **Min lift slider** khiskao: "Sirf strong rules bache."
8. **Chart 10, SHAP:** "Model 83% AUC deta hai, aur ye bhi batata hai ki *kyun*. Black box nahi hai."
9. Kisi bhi chart ka **"View data table"** kholo: "Har chart ka data table hai, accessibility ke liye."
10. *(Optional, 30 s)* Upar **Overview** tab dabao: "Yahi Reports page dukaan ki apni sale bhi dikhata hai. Future mein yahi pipeline real kiranaOS bills pe chalega."

---

## 5. Numbers yaad rakhne layak

| Cheez | Value |
|------|-------|
| Orders | 34,21,083 (34.2 L) |
| Customers | 2,06,209 |
| Products · aisles · departments | 49,688 · 134 · 21 |
| Items sold | 3.38 Cr |
| Avg basket | 10.1 items |
| Reorder rate | 59% |
| Median gap between orders | 7 days |
| Peak hour | Monday 10 AM |
| Biggest departments | Produce 29.2%, Dairy & eggs 16.7% |
| Top repeat aisle | Milk, 78% |
| Rules | 400 rules from 6 lakh sampled baskets |
| Strongest rule | Frozen blueberries → strawberries, 23% confidence, lift 23.7 |
| Segments | 4 (K-means), PCA keeps 79% of variation |
| Model | LightGBM on 16.1 L customer–product pairs, ROC-AUC 0.833, precision 38% / recall 50% at threshold 0.21, positive rate 9.7% |

---

## 6. Viva mein pooche jaane wale sawaal (aur jawab)

**Q: Indian data kyun nahi liya?**
Koi public Indian kirana transaction dataset nahi hai. Instacart ka structure kirana bill jaisa hai. Pipeline generic hai, real kiranaOS bills pe bhi chal sakti hai.

**Q: Support, confidence, lift kya hai?**
- Support: kitne baskets mein dono items saath hain.
- Confidence: A khareedne waale mein se kitne B bhi khareedte hain.
- Lift: confidence ÷ B ki normal popularity. Lift > 1 matlab chance se zyada saath bikte hain. Lift 24 matlab 24 guna zyada.

**Q: K = 4 kyun?**
Business interpretability ke liye: 4 segments ke 4 clear actions bante hain (reward, nudge, remind, win back). Code mein k = 4 fixed hai, elbow ya silhouette test nahi chalaya. Agar pooche to seedha bolo: "k ko 3–6 pe elbow/silhouette se validate karna next step hai." Features standardise kiye the: orders, basket size, avg gap, reorder share, variety.

**Q: PCA kyun?**
5 features ko 2-D map pe dikhane ke liye. 2 components 79% variation rakhte hain, isliye map bharosemand hai.

**Q: ROC-AUC 0.833 ka matlab?**
Agar ek random "khareedega" aur ek random "nahi khareedega" pair lein, to model 83% baar sahi wale ko zyada score deta hai. 0.5 = random guess. Split customer ke basis pe tha (80/20), to test customers model ne pehle dekhe hi nahi the.

**Q: Precision sirf 38% kyun?**
Sirf 9.7% pairs positive hain (imbalanced data). Random guess ka precision ~10% hota, to 38% lagbhag 4 guna behtar hai. Threshold 0.21 rakha taaki recall 50% rahe. Reminder ke liye miss karna galat reminder se zyada mehenga hai.

**Q: SHAP kya hai?**
Har prediction ko features mein baant'ta hai: kis feature ne "haan" ki taraf dhakela, kisne "na" ki taraf. TreeSHAP LightGBM ke liye exact aur fast hai.

**Q: Ye DVA kaise hai, sirf ML nahi?**
- **Linked views:** heatmap brush → department chart, department chip → 5 charts.
- **Overview first, details on demand:** KPIs, phir charts, phir tooltip aur data table.
- **Har chart ek sawaal ka jawab hai**, aur har chart ke upar uska takeaway likha hai.
- **Colour-blind-safe palette:** script se validate kiya, ek hi palette har jagah.
- **Sahi chart sahi data ke liye:** heatmap (2 categorical × count), sunburst (hierarchy), log-scale scatter (skewed counts), bump chart (rank), beeswarm (SHAP).

**Q: Charts kis library se bane?**
Koi chart library nahi. React mein hand-built SVG, taaki har interaction pe poora control ho. Data Python se ek 0.45 MB JSON mein aata hai.

**Q: Limitations?**
US online grocery data hai, Indian walk-in nahi. Prices nahi hain, to revenue analysis nahi. Calendar dates nahi, to festival effect nahi. Gaps 30 din pe capped hain. Rules top 120 products aur 6 lakh baskets ke sample pe hain.

**Q: Future scope?**
Real kiranaOS bills pe pipeline, credit (udhaar) risk score repayment history se, price/margin analytics, festival aur weather ke saath forecasting.

---

## 7. Files kahan hain (agar koi code dikhane bole)

| What | Path |
|------|------|
| Analysis pipeline (Python) | `analytics/build_insights.py` |
| Output data | `public/insights/instacart.json` |
| Basket Lab charts (React) | `src/components/BasketLab.tsx` |
| Reports page | `src/app/reports/page.tsx` |
| Slides · report | `docs/KiranaLens_DVA_Presentation.pptx` · `docs/KiranaLens_DVA_Report.docx` |
| Static chart images | `public/insights/*.png`, `docs/figures/` |
