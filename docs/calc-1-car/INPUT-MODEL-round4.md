# Input-model correction (round 4) — global vs per-actor placement

Date 2026-06-18. Owner caught a redundancy: ex-showroom price / loan / base-interest were asked
at the TOP **and** per-actor. Root cause: per-actor fields were ADDED without removing the now-
redundant global ones; the BA audit checked domain completeness, not **input-model placement**
(an information-architecture concern). Independent domain+IA analysis produced the model below.

**The deciding question for every input:** *holding the car and horizon fixed, can two different
actors legitimately have different values?* YES → actor card (conditional if only some actors);
NO → top (CAR property / HORIZON / GLOBAL assumption). A field with BOTH a top control and a
per-actor override is the redundancy red flag.

## Top box — "Your car & horizon" (common to all actors)
- Car specs: Fuel · Engine cc · Length → derived **GST %** (editable) · **Road-tax %** (editable, state-prefill) · on-road chip
- Running costs/yr: Fuel · Maintenance (yr1) · Insurance (yr1, base) · Tolls/parking
- Car financial: Lease rental % · Resale drop %/yr
- Horizon: **Tenure (months)** · **Hold for (years)** · 180-day first-year depreciation toggle
- Global assumption: Opportunity cost %
- (internal seeds, not shown: slabPct / corpPct feed per-actor tax defaults)

## Per-actor card — only what differs by buyer
Always: **Buy ₹** (default = sticker) · **Tax %** (default = basis)
Loan-mode actors: **Loan ₹** · **Interest %** (default = base + risk premium)
Conditional:
| Field | Shown only for |
|---|---|
| Business-use % | business actors (se/HUF, LLP, company, hire, owner-driver) |
| CTC perquisite / mo | the CTC actor |
| Commercial insurance uplift % + extra registration ₹ | commercial/yellow-board actors (hire, owner-driver) |

## Removed from top
ex-showroom price · loan amount · base interest · business-use % · CTC perquisite · commercial deltas.

## Judgment calls (decided, overridable)
- Opportunity-cost % → GLOBAL (one apples-to-apples comparison assumption; per-actor WACC = YAGNI).
- 180-day depreciation toggle → HORIZON (an acquisition-timing fact, not a buyer trait).
- Commercial uplift/perquisite values → single shared values, but EDITED on the relevant actor
  card (shown in context; not in a global drawer).
- Mileage (fuel/misc) held constant across actors (per-actor mileage = future feature).

## Engine note
The engine was ALREADY per-actor-correct (actorBuyPrice/actorLoanRatePct/actorTaxRate; bizPct
gated on actor.biz; perq only for CTC; commercial only for commercialReg). This round moves the
UI to match: per-actor loan + per-actor business-use overrides added; the rest is field relocation.
