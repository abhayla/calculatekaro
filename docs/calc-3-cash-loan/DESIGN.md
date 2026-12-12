# Calculator #3 — Cash vs Loan (opportunity-cost)

**Status:** design approved 2026-07-03 (brainstorming). Awaiting spec review → implementation plan.
**Author:** brainstorming session (PM → Systems Architect).
**Canonical design SSOT for calc-3.** Tax/return facts here are the authoritative source for the engine tests.

---

## 1. What it answers

For a large purchase, are you **wealthier paying cash, or taking a loan and keeping your
cash invested?**

Both paths deploy the **same total money** and end owning the **same asset**, so the asset
value cancels out and the tool races the two resulting **investment corpuses**. This is the
opportunity-cost decision — distinct from calc-1 (Car Buy), which compares financing *modes*
for one specific asset (a car) on after-tax TCO. Calc-3 is **asset-agnostic**.

**Primary user:** a salaried/self-employed Indian with the cash to buy outright, deciding
whether to instead finance and invest — the "should I really pay cash?" question.

---

## 2. The model (the credibility core)

At t0 both people have `price` in cash available.

- **CASH path:** buy outright → ₹0 invested, but ₹0 EMI. They invest the **EMI-sized amount
  monthly** (a SIP) for the tenure.
  `corpus_cash = FV_SIP(EMI, r_monthly, months)`
- **LOAN path:** pay `down = price × downPct`, invest the **freed lump** `price − down`, and
  pay EMIs (nothing extra to invest).
  `corpus_loan = FV_lump(price − down, r_monthly, months)`

Both corpuses then pay **gain-tax** (see §4). Both own the same asset. **Winner = larger
after-tax corpus.**

**Why this is fair (not hand-waved):** in present-value terms both paths invest the *same*
principal — an EMI stream discounted at the loan rate equals the loan principal (`price − down`).
So the ONLY drivers of the outcome gap are (a) SIP-vs-lumpsum timing and (b) the spread between
the **loan rate** and the **expected return**. If return ≫ rate, the loan's lump-sum head start
wins; if return = 0, cash always wins.

> **Timing footnote (be honest about the model):** the SIP is contributed at the **start of each
> month** (annuity-due, `×(1+r)`), which gives the CASH path a small systematic timing edge. At
> *return = loan rate* the SIP corpus `P(1+i)^(n+1)` slightly exceeds the lump `P(1+i)^n`, so cash
> wins by a hair and the true **break-even sits just below the loan rate**, not exactly on it. This
> is a deliberate, disclosed asymmetry (real SIPs debit at month start) — not perfect neutrality.
> The engine implements this faithfully; surface it as an in-app footnote so the claim is honest.

### Formulas

```
months        = tenureYears × 12
r_monthly     = expectedReturnPct / 100 / 12
EMI           = P·i·(1+i)^n / ((1+i)^n − 1)   where P = price − down, i = loanRate/12/100, n = months
FV_lump(L)    = L · (1 + r_monthly)^months
FV_SIP(A)     = A · [ ((1+r_monthly)^months − 1) / r_monthly ] · (1+r_monthly)   // SIP at start of month
gainTax(corpus, contributed, class) = see §4
```

**Edge/guard rules (must have tests):**
- `r_monthly == 0` → `FV_lump = L`, `FV_SIP = A × months` (avoid divide-by-zero).
- loan rate `== 0` → `EMI = P / n`.
- `down == price` (100% down) → loan path degenerates to cash; corpus_loan lump = 0.
- All derived numbers guarded finite (no NaN/Infinity) per `output-plausibility-verification.md`.

---

## 3. Inputs

| Input | Type | Default | Notes |
|---|---|---|---|
| Purchase label | text (optional) | "" | cosmetic/context + GA; not used in math |
| Price | ₹ | 2,000,000 | the purchase amount |
| Down-payment % | % | 20 | editable 0–100 |
| Loan rate % | % p.a. | 9 | reducing-balance |
| Tenure | years | 5 | floored to ≥1 |
| Asset class | {Equity, Debt, FD} | Equity | **derives** default return + gain-tax treatment |
| Expected return % | % p.a. | derived (see §4) | editable override |
| Income-tax slab % | % | 30 | drives Debt/FD gain-tax |

The user never types a gain-tax %, mirroring calc-1's "we derive it" philosophy — the asset
class sets it (editable).

---

## 4. Returns & gain-tax by asset class (derivation)

Lives in `derive.ts` (or the engine file) as `deriveReturnDefault(class)` + `gainTaxPct(class, slab)`.

| Class | Default return % | Gain-tax treatment (FY 2025-26) |
|---|---|---|
| Equity | 12 | LTCG **12.5%** on gains above ₹1.25L/yr exemption (holding > 1yr assumed) |
| Debt fund | 7 | taxed at the user's **slab %** (post-Apr-2023 debt-fund rule: no LTCG benefit) |
| FD | 6.5 | interest taxed at **slab %** |

**v1 simplification (documented):** the ₹1.25L equity LTCG exemption is applied **once against
the total gain at exit** (not annually) — a conservative approximation; note it in-app. Slab
applies to the whole gain for Debt/FD. All figures editable; all cited from FY2025-26 rules.
Planning-grade, surfaced in-app as "not tax advice".

---

## 5. Outputs

**Headline (KPI):**
- **Verdict badge:** "Take the loan" / "Pay cash" (whichever after-tax corpus wins).
- **₹ delta:** "Taking the loan leaves you **₹X richer / poorer** after N years."
- **Subtitle:** that delta as **% of price**.

**Supporting metrics:**
- After-tax corpus for each path (Cash vs Loan).
- Total loan interest paid.
- **Break-even return %** — the expected return at which the two paths tie (the standout
  insight; solved numerically by bisection over return).
- **Corpus-over-time chart** — both paths' corpus by year (reuse `CumulativeChart`).
- **Compact year-by-year table** — reuse the `BreakdownTable` pattern (year, cash corpus,
  loan corpus, running delta).

---

## 6. Shell integration (unchanged pattern)

- `src/lib/calculators.ts`: add `{ id: "cash-loan", name: "Cash vs Loan", icon: "💸",
  category: "Loans", blurb: "Pay cash or take a loan & invest? Opportunity-cost, tax-aware.",
  live: true }`.
- `src/App.tsx`: add a `"cash-loan"` view branch (thin router, no router lib).
- `src/components/CashLoanCalculator.tsx`: owns its own state; picker/InputPanel-style inputs
  → engine → report. Follows `CarCalculator.tsx` / `CtcCalculator.tsx`.
- Styles reuse `dashboard.css` + `round2.css` (add `cash-loan.css` only if a genuinely new
  layout need appears).

---

## 7. Files

| File | Purpose |
|---|---|
| `src/lib/cash-vs-loan.ts` | pure engine: EMI, FV_SIP, FV_lump, gain-tax, break-even, `computeCashVsLoan(inputs)` |
| `src/lib/cash-vs-loan.test.ts` | unit tests + plausibility bounds (§8) |
| `src/components/CashLoanCalculator.tsx` | view + state + report render |
| `src/lib/calculators.ts` | +1 catalogue entry |
| `src/App.tsx` | +1 view branch |
| `docs/calc-3-cash-loan/DESIGN.md` | this doc (SSOT) |

Engine stays framework-free and fully unit-tested (calc-1/calc-2 convention). No financial
math in components.

---

## 8. Testing / Definition of Done

- Unit: `EMI`, `FV_SIP`, `FV_lump` against hand-computed values; per-class gain-tax; break-even
  solver converges.
- **Plausibility bounds** (default path, per `output-plausibility-verification.md`):
  - return ≫ loan rate → loan wins (positive delta).
  - return = 0 → cash wins.
  - return == loan rate (roughly) → delta near break-even, small.
  - down = 100% → loan ≈ cash (delta ≈ 0).
  - all outputs finite, no NaN/Infinity/negative-corpus.
- Build + `npm test` green before "done".
- G1 design gate: this doc approved. G2 feature gate: verified UI before release.

---

## 9. Explicitly out of scope (v1, YAGNI)

- Home-loan tax breaks (Sec 24b / 80C) — the *specialized* variant deliberately deferred.
- Prepayment / part-payment modelling.
- Variable/floating rates, step-up SIPs, inflation adjustment.
- Loan processing fees, insurance, affordability (income) check.
- Extending the investment horizon **beyond** the loan tenure (horizon = tenure in v1).

---

# v2 — Actor dimension (approved 2026-07-04, G1)

**Why:** the single-actor v1 dropped this app's core value axis — the *same* cash-vs-loan
decision has a *different* answer per actor because loan-interest deductibility and the
applicable tax rate differ. v2 makes the engine actor-aware and lets the user compare
actors side by side (mirrors calc-1).

## Actors (all 9 from calc-1 `ACTORS`, reduced to two cash-vs-loan levers)

Each actor → `{ interestDeductible: boolean, incomeRatePct: number, applicable: boolean }`.
`incomeRatePct` is the rate on the interest shield AND on debt/FD gains: slab-based actors
use the user's `slabPct` input; fixed-rate actors use their entity rate.

| id | Actor | interestDeductible | incomeRatePct | applicable |
|----|-------|--------------------|---------------|------------|
| sal | Salaried — personal | false | slabPct | true |
| ctc | Salaried — employer/CTC | false | slabPct | **false** (employer owns; no personal cash-vs-loan choice — render "not applicable", not a fake number) |
| se | Self-employed / HUF | true | slabPct | true |
| llp | Partnership / LLP | true | 30 | true |
| co | Company (Pvt Ltd) | true | 25.17 | true |
| hire | Hire / transport | true | 30 | true |
| driver | Owner-driver (44AE presumptive) | false | slabPct | true |
| trust | Trust / NGO (exempt) | false | 0 | true |
| dealer | Car dealer (inventory finance) | true | 25.17 | true |

## Model (per applicable actor)

Both paths deploy the same total money and own the same asset (asset value cancels).

**LOAN path:**
- Base corpus = `fvLump(price − down, return, months)` (the freed lump).
- **Interest tax shield** (only if `interestDeductible`): for each year `y = 1..tenure`, the
  interest paid during year `y` × `incomeRatePct` is refunded at year-end and reinvested for
  the remaining `(tenure − y)` years at the expected return. Sum → `shieldCorpus`. The
  refunded principal (Σ yearly interest × rate) is a contribution; its growth is a gain.
- `contributedLoan = (price − down) + Σ(yearly interest × rate)`; `corpusLoanGross = base + shieldCorpus`.

**CASH path:** unchanged — `fvSip(EMI, return, months)`; `contributedCash = EMI × months`.
No loan ⇒ no shield.

**Gain tax** (both paths, applied to `gross − contributed`):
- **Equity → 12.5% LTCG for EVERY actor** (asset-based, ₹1.25L exempt once at exit) — NOT the
  actor's slab/corp rate. This is the corrected reading of "actor-rate gains".
- **Debt / FD → `incomeRatePct`** (the actor's rate: slab / 30 / 25.17 / 0).
- Trust (`incomeRatePct = 0`) ⇒ gains untaxed.

Winner = larger after-tax corpus, per actor. The **interest shield makes the loan win by a
wide margin for deductible high-rate actors (company, LLP, business) and not at all for
salaried/presumptive** — that spread across actors IS the headline insight.

## Inputs (added)
- **Actor multi-select** (checkboxes, mirroring calc-1's `ScenarioSelector`): pick which of the
  9 actors to compare. Default: salaried + self-employed + company checked.
- Existing shared inputs unchanged (price, down%, loan rate, tenure, asset class, return, slab).

## Outputs (changed)
- **Per-actor ranked comparison** (like calc-1's rank list): one row per selected applicable
  actor — verdict (loan/cash) + ₹ delta + break-even — sorted so the reader SEES which actors
  the loan wins for. `ctc` (not applicable) renders a muted "employer owns it — no cash-vs-loan
  choice" row.
- Keep the single-actor detail (corpus chart + year table) for the currently-focused actor.

## Tests / DoD (added)
- Per-actor engine tests: salaried (no shield) == v1 result; company/LLP (shield) → loan delta
  strictly greater than salaried's; trust → gains untaxed; equity gain-tax == 12.5% regardless
  of actor; debt/FD gain-tax scales with incomeRatePct.
- Plausibility: deductible high-rate actor's loan delta > non-deductible actor's, same inputs.
- Component test: N selected actors → N verdict rows; ctc shows the not-applicable row.

---

# v3 — FINAL (approved from mockup G, 2026-07-04) — BUILD THIS

Supersedes v1/v2 for the build. Visual spec = `docs/calc-3-cash-loan/mockup-G-final.html` (port its
exact layout/CSS). Math spec below.

## The decision
"I need ₹L for a purchase. Pay cash (use my ₹L), or take a ₹L loan and keep my ₹L invested?"
Purpose-agnostic — only the **loan amount** matters, not the asset. Compared for TWO buyers side by side.

## Inputs (global, §1)
- **loanAmount** ₹ (the money in question; default 25,00,000) — replaces price+down.
- loanRatePct (default 9), tenureYears (default 5), expectedReturnPct (default 10), assetClass {equity|debt|fd}.

## Actors (exactly 5 — vehicle-specific ones removed; each = {interestDeductible, incomeRatePct})
| id | Actor | interestDeductible | incomeRatePct |
|----|-------|--------------------|---------------|
| sal | Salaried — personal | false | slabPct (editable, default 30) |
| se | Self-employed / HUF | true | slabPct (editable, default 30) |
| llp | Partnership / LLP | true | 30 (auto) |
| co | Company (Pvt Ltd) | true | 25.17 (auto) |
| trust | Trust / NGO (exempt) | false | 0 (auto) |

`incomeRatePct` = the rate on the interest shield AND on debt/FD gains. Slab actors take the user's
editable slab; fixed-rate actors use their entity rate. A buyer's slab input lives IN its column.

## Model (per actor; both paths deploy the same money, own the same asset → asset cancels)
- **EMI** = emi(loanAmount, loanRatePct, months).  months = tenureYears×12.
- **CASH path:** pay ₹L cash; invest the EMI as a monthly SIP. `corpusCashGross = fvSip(EMI, g, months)`,
  `contributedCash = EMI×months`.
- **LOAN path:** take the ₹L loan (pay EMI); keep ₹L invested as a lump.
  `corpusLoanGross = fvLump(loanAmount, g, months) + interestShield`.
  **interestShield** (only if `interestDeductible`, else 0): for each year y=1..tenure, the interest paid
  that year × `incomeRatePct` is refunded at year-end and reinvested for the remaining (tenure−y) years at g.
  `contributedLoan = loanAmount + Σ(yearly interest × incomeRatePct)`.
- **Gain tax** (both paths, on gross−contributed): **equity → 12.5% LTCG for EVERY actor** (₹1.25L exempt once);
  **debt/FD → incomeRatePct**; trust (incomeRatePct 0) ⇒ untaxed.
- **Winner** (per actor) = larger after-tax corpus; delta = loanNet − cashNet.
- **breakEvenReturn(actor)** = the g at which cashNet==loanNet (bisection). For a non-deductible actor it sits
  just above the loan rate; the shield pulls it well below for deductible actors — THAT spread is the value.

## Engine API (extend `src/lib/cash-vs-loan.ts`)
- `CASH_LOAN_ACTORS` (the 5), `resolveActor(id, slabPct)` → {interestDeductible, incomeRatePct, name}.
- `computeCashVsLoan(inputs, actor)` → per-path gross/net corpus, tax, EMI, interest, shield, delta, winner, break-even.
- `compareTwo(inputs, actorAId, actorBId, slabs)` → the two ActorResults for the 4-column grid.
- Keep finite-guards + rate clamps. Add per-derivation fields so the UI tooltips show the math
  (e.g. `emi`, `totalInterest`, `interestShield`, corpus build-up parts).

## UI (port mockup G exactly)
§1 loan inputs · §2 two buyer <select>s, **A≠B mutually exclusive** (5 actors), per-buyer slab shown in
its column · §3 4-column grid ([A cash|loan][B cash|loan]) with clean cells + **hover/tap tooltips** carrying
the derivation · §4 grouped who-wins **bar chart** + company **why-waterfall** (SVG, computed from the engine)
· §5 bottom-line summary. Reuse `format.ts`; self-contained component (calc-2 pattern); NO math in the component.

## Tests / DoD
- Engine: salaried (no shield) cash vs loan; company shield > 0 and loan-delta > salaried's at same inputs;
  equity gain-tax==12.5% for every actor; debt/FD scales with incomeRatePct; trust untaxed; break-even
  ordering (deductible actor's break-even < non-deductible's); the verdict FLIPS at ~10% (salaried→cash,
  company→loan). Plausibility bounds + finite guards.
- Component: 2 buyers → 4 columns; A≠B enforced; tooltip content matches engine; winner highlight correct.
- `npm test` + `npm run build` green; drive the live UI at 390/1280.

## 2026-12-12: page moved to the registry module

Owner approved mock-up 2 (one buyer type, verdict, both paths, break-even). The hand-built page
`CashLoanCalculator.tsx` and `cash-loan.css` are deleted; `/cash-vs-loan/` is now the module's own
page (`src/calculators/cash-loan/`: `index.ts`, `view.tsx`, `seo.json`, README). The engine in
`src/lib/cash-vs-loan.ts` is unchanged and still the source of the numbers. The two-buyer grid,
grouped bars and waterfall are retired: to compare two buyers, add the card twice. The loan runs
for the shared Workspace horizon. Sections above that describe the old component are history.
