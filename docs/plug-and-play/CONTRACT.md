# Plug-and-play calculator contract (SSOT)

Types live in `src/calculators/core/types.ts`. This doc explains the semantics; the
types are the authority on shapes. Decision date: 2026-12-11.

## Adding a calculator

1. Create `src/calculators/<id>/index.ts` with a **default export** from
   `defineCalculator({ manifest, schema, compute })` (`core/schema-validation.ts`).
2. Add `README.md` (inputs, formula, assumptions) and `<id>.test.ts` next to it.
3. Done. `core/registry.ts` discovers `src/calculators/*/index.ts` via `import.meta.glob`;
   the Workspace, comparison engine and UI never import a calculator. A calculator may
   import only from `../core/*`, never from another calculator.

## compute(inputs, globals) -> StandardResult

- `defineCalculator` wraps `compute`: raw inputs are validated against `schema`
  (range, type, option, ISO date, unknown keys) and an `InputValidationError`
  listing every problem is thrown before the formula runs. Your `compute` receives
  validated values with defaults filled in. It must be pure and deterministic.
- `globals` = `{ startDate, horizonMonths, inflationPct, taxSlabPct }`. Start date
  and horizon are workspace-only so comparisons align; a Workspace instance may
  override `inflationPct` and `taxSlabPct`.
- Always build the result with `buildStandardResult` (`core/cashflow-math.ts`) so
  summary metrics are derived identically for every calculator.

## StandardResult semantics

| Field | Meaning |
|---|---|
| `cashflows` | Dated, monthly (month 0..horizonMonths), **post-tax** money events. Negative = paid in, positive = received. Include the exit / liquidation at the horizon (net of exit tax). |
| `timeline` | Exactly `horizonMonths + 1` points: pre-tax value of the holding (liability = negative). After an early maturity, matured money stays as cash value. |
| `summary.totalInvested` | Σ negative cashflows (positive number). |
| `summary.postTaxValue` | Σ positive cashflows. |
| `summary.totalGain` | `postTaxValue − totalInvested` (net, post-tax). |
| `summary.xirrPct` | XIRR of the post-tax cashflows, Actual/365. |
| `summary.finalValue` | Last timeline value (pre-tax). |
| `summary.realValue` | Positive cashflows discounted to the start date at `inflationPct`. |
| `summary.liquidityDays`, `risk` | Days to cash; `low` / `medium` / `high`. |
| `breakdown` | Free-form labelled items (`inr` / `percent` / `number` / `text`). Must be non-empty. |
| `warnings` | Human-readable caveats (e.g. tenure ≠ horizon). |

Liabilities (home loan) model repayments as negative cashflows and a negative
timeline; the same summary derivation applies.

## Workspace (`core/workspace.ts`)

State = `{ version, assumptions{startDate, horizonYears, inflationPct, taxSlabPct}, instances[] }`,
max 5 instances, same calculator addable repeatedly. `serializeWorkspace` /
`parseWorkspace` round-trip it as a URL-safe base64 JSON string (shared via
`#w=<string>`).

## Comparison (`core/comparison.ts`)

`compareResults(entries)` reads only `StandardResult`: metric table with
winner-by-metric (`totalInvested` is never highlighted), overlaid timelines and a
merged cashflow table. No pair-specific logic anywhere.

## Quality gates (every PR)

Reference-value unit tests · contract test (`core/registry.test.ts` runs every
registered calculator through `standardResultViolations`) · registry test (listed,
addable to a Workspace and comparable with FD) · folder README.

## Migration status of pre-contract calculators

See `docs/plug-and-play/MIGRATION.md`.
