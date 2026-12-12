# Car Buy (`car`)

Net after-tax cost of owning and running one car for one buyer type and one way of paying. The
card is a thin adapter over the unchanged engine `src/lib/car-finance.ts` (`computeScenario`);
`car.test.ts` holds the parity grid against it. Design record: `docs/calc-1-car/`.

## Inputs

| Key | Meaning | Default |
|---|---|---|
| `actor` | Who is buying (9 buyer types from `ACTORS`) | Salaried, personal |
| `mode` | Loan, full cash, lease, presumptive, employer car, dealer stock. An unsupported pair falls back to the buyer's first mode with a warning | Loan |
| `fuel`, `engineBand`, `lengthBand` | Generic car specs. They decide the GST inside the price and the employer-car perquisite; neither is typed | Petrol, 1201 to 1500 cc, over 4 m |
| `price`, `loan`, `ratePct`, `tenureMonths` | Ex-showroom price (GST inside), loan, headline rate (buyer risk premium is added by the engine), tenure | ₹20L, ₹15L, 9.5%, 72 months |
| Advanced | Business use, fuel, maintenance, insurance, other running cost, road tax %, lease rental %, corporate tax %, return given up, resale drop, 180-day first-year depreciation toggle | engine defaults |

Years the car is kept = the shared horizon. The manifest sets `defaultHorizonYears: 6`, so the
car's own page opens on 6 years, not the usual 10. Tax slab = the shared slab.

## Formula and sources

- GST band: 56th GST Council reform, effective 22 Sep 2025, no cess. Small car (petrol, CNG or
  hybrid up to 1200 cc, diesel up to 1500 cc, and up to 4 m long) 18%, otherwise 40%
  (`deriveGstPct` in `src/lib/derive.ts`). Each engine band is modelled at its top cc.
- Employer-car perquisite: Income-tax Rules 2026, ₹5,000 a month up to 1.6 litres, ₹7,000 above
  (`carPerquisiteMonthly`).
- Net cost = car + road tax + TCS + interest + running costs + return given up − resale − tax
  saved (depreciation, interest, running cost, GST credit, TCS credit, less tax on sale above
  written-down value). Per-buyer treatment and sources: `docs/calc-1-car/VALUE-AND-USE-CASES.md`.

## Result view (`view.tsx`)

Headline net cost and cost a month, the lines that add up to it (`costLines` in `cost-lines.ts`,
tested to reconcile for all 22 buyer and mode pairs; the 1% TCS is paid and credited back, so it
is netted out, and "Tax saved" is net of tax on a sale above written-down value), then "Same car, other buyer types": the chosen pair
plus the ticked ones (default six), with the existing ranking, year-by-year chart, breakdown
table and depreciation schedule. The ticks are view state only; they are not part of the
shareable link.

## Assumptions and limits

- Per-buyer overrides of price, loan, rate, tax rate and business use (old hand-built page) are
  gone: every buyer type is compared on the same car and loan. Add the card twice to model two
  different deals.
- Road tax is a typed % (default 10%); the state pre-fill was dropped with the old page.
- Electric cars are not modelled. Planning estimates, not tax advice.
