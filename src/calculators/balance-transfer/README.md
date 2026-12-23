# Home Loan Balance Transfer (`balance-transfer`)

Answers: "I have a home loan and a lower-rate offer. Is it worth switching, how much do I save, and when do I get the cost back?" Spec and reviews: `docs/calc-evidence/balance-transfer/` (the spec there is the source of truth).

**Inputs:** loan still owed, years left, rate now, rate on the new offer, one all-in cost of switching, and optional years on the new loan (blank = same as years left). Months = years x 12, rounded.

**Model:** EMI = P r (1+r)^n / ((1+r)^n - 1). Stay total = old EMI x months left. Switch total = cost + new EMI x new months. Saving = stay minus switch. Break-even = first month the running "ahead by" is level or better, reported only when switching saves money and the EMI does not rise. One headline rule applies (see `headlineFor` in `index.ts`), so a longer new loan that lowers the EMI but loses money is called out.

**Rules:** the RBI no-pre-payment-charge rule for floating-rate loans lives in `core/loan-rules-constants.ts` (entry `rbi-prepayment`, source, quote, check date) and the page shows the date.

**Result:** the cost on day 0 and the new EMIs as negative cashflows; if the new loan outlasts the compare horizon the balance is one exit cashflow and a warning says so. Risk low, liquidity 0, after-tax equals pre-tax. Timeline is minus the new loan's balance. Return-rate rows show n/a in Compare (no money received), like Home Loan.

**Files:** `switch-math.ts` (pure maths), `index.ts` (schema, headline, captions, compute), `view.tsx` (page), `dates.ts`, `seo.json`.
