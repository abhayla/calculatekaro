# Calculator #1 — BA Discovery (complete): value, actors, lifecycle TCO, component×actor matrix

Research-grounded (India, FY2025-26). Built by running the hub `ba-discovery-checklist.md`:
actors · value-per-actor · lifecycle · component×actor matrix · variants · aha-outputs.
This is the discovery that MUST precede questions → UI → build, and the artifact the
independent completeness audit checks before G1.

## 1. Value proposition (why anyone uses this)
The after-tax cost of putting the SAME car on the road differs **enormously** by who buys it
and how: a ₹20L car costs a salaried person **~₹30.5L all-in** (₹8L GST is pure dead cost),
but only **~₹18.7L** for a hire/transport business (full GST ITC + 30% depreciation) and **~₹20L**
for a dealer. Over a 5–6 year hold, the gap across "personal vs firm vs company vs CTC-car",
"loan vs cash", and "ICE vs EV" routinely runs **₹3–20 lakh** and is non-obvious even to a CA.
A generic EMI calculator cannot answer "which entity + financing is cheapest for ME, all-in,
over N years?" — that is the differentiated value.

## 2. Actors (9 distinct — primary = self-employed/proprietor & small company)
| # | Actor | Depreciation | Interest | Opex | GST ITC on car | Notes |
|---|---|---|---|---|---|---|
| 1 | Salaried — personal | ✗ | ✗ | ✗ | ✗ | baseline; everything is dead cost |
| 2 | Salaried — employer/CTC car | n/a | n/a | n/a | n/a | employer owns+runs; taxed only on perquisite (₹5,000–7,000/mo from 1-Apr-2026, [Income-tax Rules 2026, effective 1-Apr-2026](https://upstox.com/news/personal-finance/tax/final-income-tax-rules-2026-notified-hra-to-new-vs-old-regime-what-salaried-employees-must-know/article-191015); was ₹1,800–2,400) |
| 3 | Self-employed / proprietor | 15%/40%EV ×biz% | ✓ | ✓ | ✗ | **PRIMARY**; slab-rated |
| 3a | …presumptive 44AD/44ADA | ✗ (deemed) | ✗ | ✗ | ✗ | depreciation/interest deemed included |
| 4 | Partnership / LLP | 15%/40% | ✓ | ✓ | ✗ | flat 30% |
| 5 | Company (Pvt Ltd) | 15%/40% | ✓ | ✓ | ✗ | **PRIMARY**; 25.17%/22%/30% |
| 6 | HUF (business income) | 15%/40% | ✓ | ✓ | ✗ | slab; no 80EEB |
| 7 | Hire / transport business | **30%**/40%EV | ✓ | ✓ | **✓ FULL** | the only non-dealer who recovers car GST |
| 8 | Trust / NGO (exempt) | Sec 11(6) | cond. | applied | ✗ | exempt → no rate benefit; anti-double-dip |
| 9 | Car dealer (inventory) | ✗ (stock) | ✓ | partial | **✓ FULL** | true cost = ex-showroom only |

## 3. Lifecycle TCO model (the answer)
`Net TCO(N) = Acquisition + Σ running-costs(N) + financing − (depreciation + interest + opex tax shields) − GST ITC + opportunity cost − resale`
- **Acquisition** = ex-showroom + GST + road tax + registration + first-year insurance.
- **Running (per year, escalating/declining):** fuel (~₹90k), maintenance (₹10k yr1, +25%/yr), insurance (~₹40k yr1, −10%/yr as IDV falls), tolls/parking (~₹12k).
- **Effective interest** for a business = nominal × (1 − tax rate) (e.g. 9.5% → 6.6% at 30%, 7.1% at 25.17%).
- **Resale:** market value at exit; business = block-of-assets STCG/WDV reduction on exit.

## 4. COMPONENT × ACTOR benefit matrix (the differentiated value)
Legend: **FULL** recover/deduct · **DED** income-tax deductible only · **DEAD** sunk · **n/a**.
| Component (₹ on ₹20L car) | Salaried | CTC car | Self-emp | LLP | Pvt Ltd | HUF | Hire/transport | Trust | Dealer |
|---|---|---|---|---|---|---|---|---|---|
| GST on purchase (₹3.6L@18% / ₹8L@40%) | DEAD | n/a (employer) | DEAD¹ | DEAD¹ | DEAD¹ | DEAD¹ | **FULL ITC** | DEAD | **FULL ITC** |
| Road tax (₹0.8–4L) | DEAD | employer | DED | DED | DED | DED | DED | applied | DED |
| Registration/HSRP/hypo | DEAD | employer | cap/DED | cap | cap | cap | cap | applied | DED |
| Insurance (GST part) | DEAD | n/a | DEAD | DEAD | DEAD | DEAD | **FULL ITC** | DEAD | **FULL ITC** |
| Insurance (premium, IT) | DEAD | employer | DED | DED | DED | DED | DED | applied | DED |
| Loan interest | DEAD² | employer | DED | DED | DED | DED | DED | cond. | DED |
| Depreciation of capital | NONE | employer 15% | 15/40% | 15/40% | 15/40% | 15/40% | **30/40%** | NONE | NONE(stock) |
| Fuel | DEAD | employer | DED | DED | DED | DED | DED | applied | partial |
| Maintenance (GST ITC) | DEAD | n/a | DEAD | DEAD | DEAD | DEAD | **FULL ITC** | DEAD | DEAD |
| Maintenance (IT) | DEAD | employer | DED | DED | DED | DED | DED | applied | DED |

¹ GST ITC blocked (Sec 17(5)(a)) but the GST-inclusive cost is capitalised → depreciable.
² 80EEB (EV, ₹1.5L) expired for loans sanctioned after 31-Mar-2023.
**Asymmetry that IS the product:** the ₹8L GST on a 40%-slab car is permanent dead cost for a
salaried buyer, fully recovered by a dealer/taxi operator. Net acquisition of the SAME ₹20L car:
salaried ₹30.5L · self-employed ~₹28L · company ~₹28.4L · **hire ~₹18.7L** · **dealer ₹20L**.

## 5. Variants / axes (change the answer; must be inputs or documented assumptions)
- **GST regime date:** cess **abolished 22-Sep-2025**; new GST = **18%** (≤1200cc petrol/≤1500cc diesel & ≤4m) / **40%** (larger) / **5% EV**. Pre-22-Sep purchases used 28%+cess.
- **Tax regime/rate:** old vs new slab; company 22%/25.17%/30%; firm 30%.
- **Asset:** ICE vs EV (40% depr + 5% GST) vs strong-hybrid (40% GST); new vs used (margin scheme).
- **Business-use %** (apportions depreciation/interest/opex for actors 3–7).
- **Rules in flux:** New IT Act 2025 (Sec 32→33/34, AY27-28), draft 2026 perquisite hike, 80EEB sunset.

## 6. "Aha" outputs (what the tool surfaces)
1. Net after-tax TCO per selected scenario over N years (the headline).
2. Effective interest after set-off ("your loan really costs 6.6%, not 9.5%").
3. Net-acquisition asymmetry (same car, different real cost by actor — incl. GST recoverability).
4. Break-even: loan-beats-cash if capital earns > post-tax rate; tax-slab threshold where business pulls ahead.
5. EV vs ICE (5% vs 40% GST + 40% vs 15% depreciation).
6. Cumulative-cost-vs-years curve (where the cheaper choice flips).

## Sources & caveats
Income-tax: Sec 32/36(1)(iii)/37 (1961) → 33/38 (Act 2025); 15/30/40% depreciation; 80EEB sunset.
GST: 56th Council (eff. 22-Sep-2025) — cess abolished, 18/40/5% slabs; ITC Sec 17(5)(a)/(ab) with
hire-transport + dealer exceptions. Perquisite Rule 3(2) (draft 2026 hike). Operating-cost ranges
and IDV depreciation per IRDAI. Full source list in the two BA research transcripts (this session).
Figures are planning estimates; the engine cites each rule and is unit-tested per actor.
