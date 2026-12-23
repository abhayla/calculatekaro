# Retirement and FIRE (`retirement-fire`)

Answers: "How much do I need to retire, or to pay for my child's education, and am I on track?" One calculator with a goal picker. Spec and its reviews: `docs/calc-evidence/retirement-fire/` (the spec there is the source of truth).

**Inputs, retirement:** age now, retire at age, monthly spending (today's rupees), already saved, monthly saving; Advanced: return until and after retirement (10 and 7), money must last until age (85). **Education:** cost of the whole course today, years until it starts, years the course lasts (a part year counts whole), already saved, monthly saving; Advanced: return (10), fees rise by (8). Both: optional yearly increase of the saving. Inflation is the shared Inflation of the Workspace, not a field.

**Formula** (`plan.ts`, pure): monthly rate = (1 + yearly return)^(1/12) − 1. Saving phase of T months: balance = (balance + saving) × (1 + rate), saving raised by the yearly increase every 12 months. Payments (spending grown month by month with inflation, or one fee per course year grown by the fee rise) are taken at the start of their month. Need = sum of each payment ÷ (1 + rate after)^offset. Monthly saving needed = (need − saved × growth) ÷ weight, rounded up for display. Money lasts until the first payment the balance cannot pay in full (tolerance `closeEnough`, ₹0.005 or 1e-9 of the amount).

**Result:** cashflows are cut at the Workspace horizon (default 40 years): Already saved, Monthly saving, Retirement spending or Course fee, and the balance at the horizon as "Money left". The headline, three tiles and year table cover the whole plan, even past the horizon (a caption says so). Risk medium, liquidity 3 days, no tax is taken out.

**Assumptions:** the visitor's own returns, used as typed; one inflation for the page; spending inflates every month from today. This site compounds the monthly rate and saves at the start of the month; Motilal Oswal MF and Finnovate divide the yearly rate by 12 and save at month end, so they ask for 5 to 10 percent less saving (research.md).

**Known spec note:** the spec pins S24's saving needed as ₹18,858; the exact figure is ₹18,858.07, which the page rounds up to ₹18,859 as the rounding rule says (the test asserts ₹18,859).
