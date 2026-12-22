# Migration of pre-contract calculators (audit 2026-12-11)

Contract: `docs/plug-and-play/CONTRACT.md`. Foundation, FD (`fd`), Mutual Fund SIP (`sip`) and the pre-leased apartment (`apartment`) are done; all return a pre-tax core plus the `afterTax` layer.
The three older calculators still run as bespoke views (`src/App.tsx`) and are NOT yet comparable.

| Calculator | Engine | Why not migrated yet | Mapping to StandardResult |
|---|---|---|---|
| Cash vs Loan (`cash-loan`) | `src/lib/cash-vs-loan.ts` | Returns a two-path verdict for two buyers, not one position | Two modules/instances: "Pay cash + SIP the EMI" and "Take loan + invest the lump". Cashflows = EMIs/SIPs out, corpus in (pre-tax core; gain tax goes in `afterTax`); the verdict becomes the generic winner-by-metric. Reuse `core/tax-constants.ts` (already shared). |
| Car Buy (`car`) | `src/lib/car-finance.ts` | Net-TCO per actor×mode matrix | One liability-style module with `actor` and `mode` as select inputs: down payment + EMIs out, resale in, negative timeline of net cost. |
| Salary & Tax Optimizer (`salary`) | `src/lib/ctc-tax.ts` | Not an investment; take-home decomposition | Stays a standalone tool (tax planner), or later feeds `taxSlabPct` into Workspace assumptions. |

Rules for each migration PR: keep the old engine's numbers (add a parity test against the legacy engine), move inputs into a declarative schema, delete the bespoke form, keep `App.test.tsx` hooks working or update them in the same PR.

## Owner decisions (2026-12-11) and plan

Decisions: (1) all calculators are tickable on the home screen; logically related ones are comparable, and the owner is asked only about pairs that truly are not related; Salary shows its own results (take-home is not an investment). (2) After Continue: one page, shared facts first, a card per ticked calculator, live results, FD / MF addable for comparison. (3) Migration keeps each tool's rich results view (like `apartment/view.tsx`) and moves inputs onto the shared schema form with shared facts. (4) New tax regime only. (5) Every migration must keep the old numbers: a parity test compares the module with the legacy engine on a grid of inputs before the legacy screen is removed.

Order (one PR each, smallest first):
1. Cash vs Loan → module `cash-loan` (two paths become two StandardResults via an `option` select; links give FD/SIP the freed cash).
2. Car Buy → module `car` (actor and financing mode become selects; negative-value liability timeline; own breakdown view).
3. Salary & Tax Optimizer → module `salary` (standalone results; exports `taxSlabPct`-style facts; old-regime logic removed per the new-regime-only decision, with a separate approved change to its UI).
4. Home screen picker + one-page flow, after the owner approves a clickable mock-up (no UI code before that).

## Owner decisions (2026-12-12, site consistency review)

1. **One calculator list.** The registry (`src/calculators/*`) becomes the only catalogue; `src/lib/calculators.ts` is deleted. Each card has Open and a Compare tick; every calculator gets its own page and URL. Why: the two hand/auto catalogues drifted (apartment, FD, SIP missing from the home grid).
2. **Salary** = new regime only, take-home focus; old regime and the "old vs new" title are removed. Listed, not tickable for compare.
3. **Tax year** lives in `src/lib/tax-year.ts` (Tax Year 2026-27, Income-tax Act 2025 wording). No year selector.
4. **Soon cards** (Home Loan, Rent vs Buy, Credit Card) are built as modules; unbuilt calculators are never listed.
5. **Release:** the single list and the tax-year update deploy first; the three new calculators follow.
6. **Six calculator screens approved (mock-up v1, 2026-12-12):** Car Buy, Cash vs Loan, Salary Take-home, Home Loan, Rent vs Buy, Credit Card; one PR each. Per-module decisions live in each folder's README.
7. **Home Loan (`home-loan`)** is a liability: EMIs and prepayments out, timeline = minus the balance, no disbursal inflow; a loan longer than the horizon is closed at the horizon with an `exit` cashflow so cards settle on the same date. No tax effect (new regime, self-occupied). Generic `.rv-*` classes in `workspace.css` are for any calculator's `view.tsx`.
8. **Credit Card (`credit-card`)** is a liability like Home Loan: one card = one payment plan (fixed amount or minimum only), the fixed plan shows the minimum-only yardstick. Minimum due = the month's interest and GST in full plus a share of the balance (RBI: the debt may not grow), and 18% GST on interest is on by default, so figures differ from the illustrative mock-up. No custom view; the generic breakdown is the result.
9. **Rent vs Buy (`rent-vs-buy`)**: equal cash on both paths (the cheaper month invests the difference; the renter invests the buyer's upfront money). One card = one path, but every card shows both exits and the verdict, so the page opens with one card instead of the two in the mock-up (two cards would repeat every field). Stay length = the shared horizon. `emiFor` moved to `core/loan-math.ts` for reuse.
10. **Cash vs Loan** own page now comes from the module (`view.tsx` shows the verdict, both paths, break-even and why, from the unchanged engine `src/lib/cash-vs-loan.ts`). Legacy page deleted; two buyers = add the card twice; loan years = shared horizon. Module v1.1.0 records the other leg of the outlay (purchase price on the cash card, EMIs on the loan card) so both cards show equal money out. See `docs/calc-3-cash-loan/DESIGN.md`.
11. **Car Buy** own page now comes from the module (v2.0.0): one buyer type and one way of paying per card, car entered as fuel, engine-size band and length band (GST and the employer-car perquisite are derived, never typed), and `view.tsx` shows the net cost, its lines and "Same car, other buyer types" with the existing ranking, chart, breakdown and depreciation tables. Legacy page, its form components and per-buyer overrides deleted. **Contract extension:** `manifest.defaultHorizonYears` (optional) sets the horizon a calculator's own page opens with (`createOwnPageWorkspace`); the car uses 6 years. A shared Workspace keeps its own horizon. Only Salary is still hand-built.
12. **Salary Take-home (`salary`)** is now a module and the last hand-built page is gone (`CtcCalculator`, `ctc.css`, `src/lib/ctc-tax.ts` with its old-regime optimizer and HR memo deleted). New regime only; income tax lives in `src/lib/income-tax.ts`. **Contract extension:** `manifest.standalone` marks a tool that answers its own question: it still returns a StandardResult (monthly in-hand credits), but gets no Compare tick, is left out of the Workspace picker, and its own page shows no shared assumptions or comparison. `STANDALONE_TOOLS` and `LEGACY_PAGES` are removed: the registry is the only list. The table above is history; every row is migrated. URL stays `/salary-tax-optimizer/` so existing links keep working.
13. **Under-construction Home (`under-construction`)** is a liability like Home Loan: own money to the builder and EMI out, timeline = minus the price still owed (loan balance plus builder payments not yet made); a purchase longer than the horizon is closed with an `exit` cashflow. **Contract extension:** the generic repeating-`rows` input (see CONTRACT.md). Decisions and sources live in the folder README.
