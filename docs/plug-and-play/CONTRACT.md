# Plug-and-play calculator contract (SSOT)

Types live in `src/calculators/core/types.ts`. This doc explains the semantics; the
types are the authority on shapes. Decision date: 2026-12-11.

## Adding a calculator

1. Create `src/calculators/<id>/index.ts` with a **default export** from
   `defineCalculator({ manifest, schema, compute })` (`core/schema-validation.ts`).
1b. Removing or renaming an input key is safe for saved links: `parseWorkspace` drops keys the schema no longer has and the missing ones take their defaults. Bump the manifest version.
1c. Optional `manifest.standalone: true` for a tool that is not an investment or liability to compare (Salary Take-home): listed and opened like any calculator and still contract-tested, but never offered for comparison; its own page shows only its form and result. The card on that page cannot be removed, a standalone instance is never a funding source for a linked input, and a share link opened in the Workspace drops standalone instances.
1a. Optional `manifest.defaultHorizonYears`: the horizon the calculator's own page opens with when the usual 10 years does not suit it (car: 6). Applied by `createOwnPageWorkspace`; a shared Workspace keeps its own horizon.
2. Add `README.md` (inputs, formula, assumptions) and `<id>.test.ts` next to it.
2a. Add `seo.json` (slug, title, description, h1, intro, FAQs; shape = `SeoRoute` without `view`). It gives the calculator its own page and URL: the home list, the menu, the router, the prerender, the sitemap and the mobile audit all pick it up. `src/lib/catalogue.test.ts` fails if a registered calculator has no page.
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
- Always build the result with `buildStandardResult` (`core/cashflow-math.ts`), passing both `cashflows` (pre-tax) and `afterTaxCashflows`, so
  summary and `afterTax` are derived identically for every calculator.
- `globals.taxSlabPct` is only used to build `afterTaxCashflows`; the core result must not change with it (registry test).

## StandardResult semantics

| Field | Meaning |
|---|---|
| `cashflows` | Dated, monthly (month 0..horizonMonths), **pre-tax** money events (owner decision 2026-12-11; supersedes the earlier "post-tax" rule). Negative = paid in, positive = received. Include the exit / liquidation at the horizon (after selling cost and loan repayment, before tax). |
| `afterTax` | Optional tax layer, **required on every result** so a Workspace never mixes taxed and untaxed modules: `{ cashflows, summary{totalGain, moneyReceived, xirrPct, realValue} }` on the same cashflows after income tax and exit tax at the slab (new regime). Shown only when the user switches "Show tax impact" on. Never exceeds the pre-tax gain. |
| `timeline` | Exactly `horizonMonths + 1` points: pre-tax value of the holding (liability = negative). After an early maturity, matured money stays as cash value. |
| `summary.totalInvested` | Σ negative cashflows (positive number). |
| `summary.moneyReceived` | Σ positive cashflows (pre-tax). |
| `summary.totalGain` | `moneyReceived − totalInvested` (net, pre-tax). |
| `summary.xirrPct` | XIRR of the pre-tax cashflows, Actual/365. |
| `summary.finalValue` | Last timeline value (pre-tax). |
| `summary.realValue` | Positive (pre-tax) cashflows discounted to the start date at `inflationPct`. |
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

## Optional result view (`<id>/view.tsx`)

A calculator may add a `view.tsx` with a default React component taking `CalculatorViewProps`
(`core/views.ts`). It is auto-discovered by folder id like the registry; the Workspace renders it
for each instance and never imports it by name. Views only read props (inputs, globals, result,
peers, `showTax`) and may import `../core/*` and shared `src/lib/*`, never another calculator.

## Comparison (`core/comparison.ts`)

`compareResults(entries, { taxImpact })` reads only `StandardResult`: metric table with
winner-by-metric (`totalInvested` is never highlighted), overlaid timelines and a
merged cashflow table. No pair-specific logic anywhere.

## Quality gates (every PR)

Reference-value unit tests · contract test (`core/registry.test.ts` runs every
registered calculator through `standardResultViolations`) · registry test (listed,
addable to a Workspace and comparable with FD) · folder README · **mobile friendly**
(most visitors use phones): every change must work at 360px and 390px with no horizontal
page scroll, 44px tap targets, 16px inputs and wide tables in a scroll wrapper. Enforced in
CI by `npm run test:mobile` (`scripts/mobile-audit.mjs`); fix shared components, not one calculator.

## Migration status of pre-contract calculators

See `docs/plug-and-play/MIGRATION.md`.

## Series links (implemented 2026-12-11)

- Money still owed at the horizon (2026-12-26): `kind: "exit"` lumps that fall in the same month are netted into one (`settledFlows`, `core/cashflow-math.ts`). A net exit below zero is a liability still owed (a loan balance closed on the last day): it is NOT counted in `totalInvested` and not in `moneyReceived`, it lowers `totalGain`, and it never produces a return rate (XIRR shows n/a when nothing comes back). So two cards that pay out the same money show the same Total invested, and `totalGain` differs by exactly what `finalValue` differs by. The comparison table reads the same netted view (`comparison.ts`). Why: a loan card and an investing card compared on one horizon showed unequal "Total invested" and a made-up XIRR.
- Every result exposes `monthlyNet` (`monthlyNetSeries`, `core/cashflow-math.ts`): per-month Σ of cashflows, pre-tax, excluding cashflows with `kind: "exit"`. Tag the sale / maturity / redemption lump with `kind: "exit"` (4th arg of `cashflowAt`).
- A schema field `{ type: "series", accepts: ["monthlyNet"], replaces?: [...] }` is link-only. The Workspace stores `instance.links[inputKey] = { fromInstanceId, exportKey }`, runs sources first, injects the series, refuses cycles, and drops links when the source is removed.
- Adding a calculator with a series input auto-links it to the first card that has no series input AND pays money out every month after day one (`paysOutEveryMonth`: Σ monthlyNet of months ≥1 is negative, e.g. EMIs, SIP instalments, rent). A card that pays income to the user (a withdrawal plan such as SWP) or has only an opening and closing lump is never a funding source, so adding FD next to it compares both on their own inputs. General rule, never per pair (2026-12-23).
- Why auto-link exists: "put the money I'd otherwise spend on this EMI / rent into an FD or SIP" is the natural reading of adding an FD next to a loan or a home. Pairs that rely on it: apartment, under-construction, home-loan, car, rent-vs-buy, cash-loan, credit-card with FD or SIP.
- The card always says it: a line "Funded from <card>. The inputs below are not used." with a **Use its own inputs** button; when unlinked and a source exists, **Fund from <card>** puts it back (`fundingSourceFor`, `linkInput`, `unlinkInput`).
- FD and SIP in funded mode (`core/funded-account.ts`): negative months are deposited, positive months withdrawn (capped at the balance, shortfall reported); exit at horizon; the gain is taxed once at the horizon in the `afterTax` layer. Own lump/SIP/tenure/payout inputs are ignored while linked (`replaces` tells the form to hide them).


## Answer position (2026-12-23)

On a calculator's own page the order is: form, answer (the module's results), then shared assumptions, the add-a-calculator picker and the comparison. The Workspace page keeps assumptions, picker, cards, results, comparison. Move, never duplicate: no figure appears twice.

## Repeating rows (2026-12-22)

A schema field `{ type: "rows", columns, default, maxRows, addLabel }` is a list the user adds to and deletes from (a builder's payment stages). It is generic: every row has the same `columns` (`text`, `date` as ISO yyyy-mm-dd or "" until picked, `percent` with optional `min`/`max` and `runningTotal` to show the running sum beside each row). Values are `RowValue[]`, validated cell by cell by `validateInputs` (`core/schema-validation.ts`) with the row number in the message, serialised into the shared Workspace link like any input, and drawn by `components/workspace/RowsEditor.tsx` (one compact line per row, the tapped row opens full-size inputs). Combine with `showWhen` to open the list from a checkbox. First user: `under-construction` (Calc: pre-EMI on a builder's stage-wise plan).

### Quantity field and fractional amounts (2026-12-23)

`{ type: "quantity", unit: "shares", default, min, max, optional }` is a plain count with a unit taken from the schema (decimals as typed, decimal keypad, `step="any"`, null when blank and optional). `AmountField.fractional: true` is for per-unit prices typed with paise: any decimal step and no rounded-rupee hint. Both are covered by the generated matrix and the saved-reference variants. Existing fields do not change.

### Rows: amount, quantity and choice columns, inline mode (2026-12-23)

Three more column types: `amount` (`default`, `min`, `max`, `optional`; number cells always accept any decimal step, so paise are kept), `quantity` (`unit` text from the schema, such as "shares"; never fixed in code) and `choice` (exactly two `options`, drawn as two 44px buttons). A blank number cell is `null` and is valid only on a column marked `optional`; any other column gives the shared "must be a number" error. Two optional field flags: `inline: true` draws every row as a card with all cells visible and editable (no tapping a row open), each control named "<column label>, row n"; `addCopiesPrevious: true` makes "add" start from a copy of the last row with date columns one calendar month later (day clamped), blanks staying blank. Rows without these flags behave exactly as before. Rows fields stay out of the generated scenario matrix and saved reference variants. Planned first users: stock-average (quantity and price) and XIRR (amount, date, choice).

## Simplicity (2026-12-13)

Input fields may carry `hidden` (stress-only, never rendered) and `showWhen` (render only while another input has a value); manifests may set `chartInResults`. Simplicity rules (general rules confirmed by the owner): `docs/plug-and-play/SIMPLICITY.md`.

## Optional numbers (blank is not zero)

An `amount`, `percent` or `duration` field may set `optional: true` with `default: null`. The form shows an empty box; clearing it gives `null`, typing 0 gives 0, and the two mean different things to `compute()`. `null` is valid only on optional fields (any other field rejects it), a typed value is range-checked as usual, and `null` survives the shared Workspace link (`#w=`) because it is plain JSON. Use it only when "no value" is a real answer (for example "no expected sale price"), never to hide a default. First user: under-construction home, expected yearly price growth.

## Fair comparison of a liability and an investment (2026-12-25)

Auto-link funds an FD or SIP from a card's whole monthly payout (EMI included). That answers "invest what I would have paid", not "prepay with my spare money or invest it". Rule: when two paths are meant to be compared they are two cards of the same calculator that pay out the same total money every month and settle at the horizon on net worth (holdings minus what is still owed), so the generic `finalValue` and `totalGain` rows decide the winner. No comparison code knows the pair. First user: Home Loan `extraGoesTo` (decision in `docs/roadmap/prepay-vs-invest.md`). A ready-made comparison is plain data in `src/lib/ready-made-comparisons.ts` (calculator ids + inputs), opened by a link to the Workspace; the Workspace never imports it.

## Optional: share answer

A calculator module may define `shareAnswer(inputs, result)` returning `{ question, answer, note? }` for the big line on its share-preview image, computed from its default inputs. See `docs/share-images/README.md`.
