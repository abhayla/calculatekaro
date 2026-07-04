# Progress: Calculator #3 — Cash vs Loan

## Session Log
- 2026-07-03 — Design approved (brainstorming) → spec `docs/calc-3-cash-loan/DESIGN.md`
  committed (c8a1812). Implementation plan written + verified (zero-open-questions gate
  passed). Handoff: user will execute via their loop-engineering harness.

## Decisions Made
- Opportunity-cost, asset-agnostic model (not car/home-specific).
- Fair same-outlay engine: CASH invests EMI-sized SIP; LOAN invests freed lump; race
  after-tax corpuses.
- Asset-class picker derives default return + gain-tax (equity LTCG 12.5%>₹1.25L;
  debt/FD at slab).
- Headline = verdict badge + ₹ delta + % of price; break-even return as the standout metric.
- v1 out of scope: home-loan tax breaks, prepayment, inflation, horizon>tenure.

## Blockers
- None. Ready to implement Task 1 (failing engine tests).
