# Simplicity rules

Status: the five General rules are **confirmed by the owner (2026-12-13)** and apply to every calculator. The apartment-only rules apply to the apartment calculator alone. Nothing here is a cap on the number of fields.

## General (confirmed by the owner)
1. Use the user's numbers as typed; no benchmarks or "typical" ranges ("If the user is saying 4% or 5% or 2% or 3%, just go with it").
2. No duplicate fields: one field per fact ("they both are duplicate").
3. Do not show the same figures twice on a page unless the duplicate is justified.
4. No field cap: each calculator asks for what it needs ("Other calculator may require more or less than 12 fields").
5. Keep things simple.

## Apartment calculator only
- A1. Fixed name; no name box.
- A2. One total price (no GST or stamp duty split), then loan amount, rate and tenure.
- A3. Guarantee years exactly as typed; one rent; "Rent starts" labelled plainly (from booking / after possession).
- A4. One exit price; no brokerage or sale-tax inputs; no buy-back month.
- A5. No possession delay, months empty or price growth inputs.
- A6. Keep the what-if table and the month-by-month table; the graph shows every option the user added.

## Under-construction home only
- U1. Stamp duty and registration is one separate amount outside the builder's price (owner decision 2026-12-22): the flat price is what the builder charges, GST included. See `src/calculators/under-construction/README.md`.

## Other calculators
Review each against the General rules; the field list is shown to the owner before any change.

Implementation notes (`hidden`, `showWhen`, `chartInResults`) are in `docs/plug-and-play/CONTRACT.md`.
