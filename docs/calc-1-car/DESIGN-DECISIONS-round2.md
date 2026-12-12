# Calculator #1 (Car) — Round-2 design decisions (post round-1 feedback)

Date 2026-06-18. Grounded in cited research (see FEEDBACK-round1.md for raw feedback).
These decisions drive the G1 mockup → TDD engine changes → review → redeploy.

## D1 — Car input mechanism (DELEGATED to me; decided)
**Curated model picker + manual fallback.** Brand → Model → Variant auto-fills
ex-showroom price, fuel, segment (cc/length band). A "Other / enter manually" mode
keeps attribute entry for the long tail. v1 seeds ~40–50 top-selling India models
(≈80% of volume) from a free 2025 dataset; quarterly price refresh. No paid live API
on the critical path (upgrade later if volume justifies).
- **Why:** every leading India tool (CarDekho, ZigWheels, v3cars, Spinny, Cars24) uses
  a picker; buyers know "Creta SX diesel", not ex-showroom price / cess band. Attribute
  entry is a CA-tool pattern (EZTax) only.
- **Template:** this picker+fallback is the reusable input pattern for ALL future calculators.

## D2 — 🔴 GST regime correction (CORRECTNESS — found during research)
India restructured car GST on **22 Sep 2025 (56th GST Council)**: compensation cess
**ABOLISHED**; new rates derived from segment+fuel:
| Segment | Rate |
|---|---|
| Small petrol/CNG/LPG ≤1200cc & ≤4m | **18%** |
| Small diesel ≤1500cc & ≤4m | **18%** |
| Mid / large / SUV (petrol >1200cc or diesel >1500cc or >4m) | **40%** |
| EV (any) | **5%** |
| Hybrid | 18% (small) / 40% (large) |
Engine currently hardcodes a global `gstPct` (default 40). → derive from {fuel, segment}.
Source: MoF 56th GST Council press release; ClearTax GST-on-cars 2026.

## D3 — Road tax derived from state (was global 10%)
Road tax = state-specific % of ex-showroom, varies by price band + fuel. Seed a state
table; example rates: Maharashtra 11–13% (petrol), Karnataka 13–18% + cess (highest),
Delhi 4–5% (EV 100% exempt), Tamil Nadu 12–20%. User picks state → derive %.

## D4 — Interest rate actor-aware (was global 9.5%)
Banks price on risk tier, not legal entity: salaried = base (~8.75%+); self-employed /
business +~50–150 bps; commercial-vehicle loan is a separate product. → per-actor base
rate (still editable). Source: BankBazaar, Carbike360.

## D5 — Tax rate per-actor (was global slab 30% / corp 25.17%)
Each actor carries its own default tax rate (still editable), not a global field:
individual = new-regime slab, Company 115BAA **25.17%** (or 22%/30%), LLP/firm 30%,
HUF slab, etc. Engine already half-does this (rate override / useCorp); finish it +
surface per-actor in UI. Confirmed correct vs research.

## D6 — "Company pays more for the same car" — HONEST verdict (mostly myth)
Ex-showroom + GST are **identical** by buyer. Real deltas: GST ITC blocked for normal
company cars (no recovery — same as individual, NOT cheaper); commercial insurance
higher; yellow-board registration differs IF registered commercial; offset by
depreciation + interest tax shields (already modelled). → model the insurance /
registration deltas, NOT a fictional higher sticker price. Show the breakdown so the
user sees why. Source: Taxwink/Piceapp (ITC 17(5)), mover.delivery (board types).

## D7 — Drop user-facing "v2" label
Title = "Car Buy Calculator" (no version). Versions stay in docs/commits only.

## D8 — Lease rental default
Keep a sensible default lease % (engine already defaults `leasePct`=28); expose as
optional, pre-filled, editable. Not a required up-front field.

## D9 — UI: input panel to top + collapsible sections
Move input from left sidebar to a TOP panel under the header, expandable/collapsible.
Apply expand/collapse to other sections (assumptions, breakdown table, chart) for a
cleaner default view. Visual language unchanged (light dashboard, Inter, existing palette).

## D10 — Multi-calculator navigation (DECIDED at G1)
**Owner picked Option 3 + Option 4 (2026-06-18):** a **home-grid landing page** (browsable
launcher of all calculators) + a **"Calculators ▾" mega-dropdown** as the in-calculator nav,
categorized (Vehicle / Loans / Investing / Tax). Reusable shell for every future calculator.
6 options were rendered to `docs/calc-1-car/nav-options/nav1..6.png` for selection.
Implementation: simple view-state routing ('home' | 'car'), no router dep needed (KISS).

## 2026-12-12: page served from the registry module (owner-approved mock-up v1, screen 1)

The hand-built page (`CarCalculator`, `InputPanel`, `CarSpecs`, `ScenarioSelector`, `KpiTiles`, `ScenarioCards`) is deleted. `/car-cost-calculator/` is now the `car` module's own page: one buyer type and one way of paying, generic specs as selects (fuel, engine-size band, length band), result view with "Same car, other buyer types" and the unchanged ranking, chart, breakdown and depreciation tables. Why: one list and one form system for every calculator (plug-and-play contract). Dropped on purpose: per-buyer overrides and the state road-tax pre-fill; engine cc is a band, not a typed number, because the bands are the only thing tax depends on and they are easier on a phone. Engine `src/lib/car-finance.ts` is unchanged. Details: `src/calculators/car/README.md`.
