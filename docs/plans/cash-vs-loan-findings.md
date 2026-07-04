# Findings: Calculator #3 — Cash vs Loan

## Discoveries
- Calc-2 (`CtcCalculator.tsx`) is the precedent for a standalone calculator: fully
  self-contained (own engine + one component tree), reuses only `src/lib/format.ts`
  (`inr`/`inrShort`/`inrGroup`) and shared CSS. It does NOT import calc-1 components.
- Calc-1's `CumulativeChart`, `BreakdownTable`, `KpiTiles` are domain-coupled to
  `SelectedScenario` / `computeScenario` — NOT generic. Port their SVG geometry into a
  local element for calc-3; do not import them.
- Engine convention (from `ctc-tax.ts`): export `Inputs`, `DEFAULT_INPUTS`, result
  interfaces, and pure compute functions; keep framework-free and fully unit-tested.
- `App.tsx` is a thin `view`-state router (currently `home`/`car`/`salary`); add a
  `cash-loan` branch. `calculators.ts` `CALCULATORS[]` drives nav + home grid.

## Constraints Found
- No router lib — view switching is a plain string state.
- All financial math must live in `src/lib/` (pure, tested); components only render.

## Key Code References
- `src/lib/ctc-tax.ts` — engine API shape to mirror.
- `src/components/CtcCalculator.tsx` — self-contained second-calculator template.
- `src/components/CumulativeChart.tsx` — SVG polyline geometry to port (W=760, H=250,
  PAD_L=58, PAD_R=14, PAD_T=14, PAD_B=28).
- `src/lib/format.ts` — `inr`, `inrShort`, `inrGroup`.
