# Rent vs Buy (`rent-vs-buy`)

"Should I rent or buy my home?" on equal cash. Design approved by the owner on 2026-12-12 (mock-up 5).

**Inputs:** path (buy / rent), total price of the home (all-in, including stamp duty and registration), down payment %, loan rate, rent today, rent rise, home price rise. Return on invested savings (12%, shown up front because it decides the answer). Advanced: loan tenure (20y), owner's upkeep (0.5% of value a year). How long you stay is the Workspace horizon, not a separate input.

**Model (`paths.ts`):** both paths pay the same money every month.
- Upfront: the buyer pays the down payment; the renter invests the same amount.
- Each month the budget is the larger of the owner's cost (EMI + upkeep) and the rent. The buyer invests budget − owner's cost; the renter invests budget − rent.
- Investments grow at the monthly equivalent of the yearly return; contributions at month end. Rent and upkeep step up once a year.
- At the end the buyer sells, repays the loan and redeems any investments; the renter redeems the corpus.
- "Buying is ahead if you stay" = the first unbroken run of whole years, up to 30, in which the buyer ends with more cash (before tax). It reads "N years or more" only if buying is still ahead at year 30; otherwise "only between N and M years", because the lead can flip back once the loan is repaid. The line names the investment return it rests on.

**StandardResult:** one card models one path; cashflows out are identical for both paths; the exit is the cash in hand. Timeline = buyer's home equity (value − loan + investments) or renter's corpus. The breakdown of either card shows both exits and the verdict, so one card answers the question; add the card twice (buy and rent) to chart both. Risk medium (buy) / high (rent), liquidity 90 / 3 days.

**Tax layer (new regime):** buyer 12.5% on the home's gain without indexation (sale after 23 Jul 2024, Finance (No. 2) Act 2024; cost is the total price; reinvestment exemptions not modelled) plus equity tax on side investments; renter 12.5% on equity gains above ₹1,25,000 (`core/tax-constants.ts`). Short stays: a home sold within 24 months is taxed at the slab; equity redeemed within 12 months at 20% with no exemption. No home-loan deductions (self-occupied, new regime). HRA is not modelled (old regime only). Not modelled: cess and surcharge (as elsewhere on the site), set-off of a loss on the home against equity gains, and the shorter holding period of the last year's SIP units. The breakdown shows the verdict before and after tax.

**Assumptions:** constant growth rates, no vacancy or moving cost, tenant's deposit ignored, society maintenance paid by whoever lives there (so it cancels out), loan EMI fixed. Planning-grade, not advice.

**Deviation from the mock-up:** the mock-up showed "Years you stay" as a field and two cards. The horizon already lives in "Years to look ahead" (own page) / Shared assumptions (Compare), and two cards would repeat every field, so the page opens with one card whose result shows both paths.

**Verified against:** values worked by hand in `rent-vs-buy.test.ts` (upfront ₹21.6L, EMI ₹56,557 by the bank formula, home value ₹80L × 1.05^10, closed-form loan balance, growing-annuity rent total) and a conservation test (no growth, no costs: both paths end with exactly the money put in).

**Simplified 2026-12-13 (owner):** one all-in price; no separate stamp duty or selling cost inputs. Note: the typed growth rate applies to the whole price, so buying looks better than with a separate, never-recovered stamp duty.
