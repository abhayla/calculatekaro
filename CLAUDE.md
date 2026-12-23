# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

**CalculateKaro** (`calculatekaro.in`) — a website of India personal-finance calculators.
Every calculator is a registry module (`src/calculators/*`, listed via `src/lib/catalogue.ts`); there are no hand-built calculator pages. Unbuilt calculators are never listed:
- **Calc #1 = Car Buy Calculator** (`view: "car"`): a net-after-tax Total-Cost-of-Ownership
  (TCO) comparator showing how the real cost of the *same* car differs by buyer type
  (salaried, self-employed, company, hire/transport, …) × financing mode (loan / cash /
  lease / CTC). Now a registry module (`src/calculators/car/`, own page
  `/car-cost-calculator/`, result `view.tsx`); the engine it replays stays in
  `src/lib/car-finance.ts`.
- **Calc #2 = Salary Take-home** (`view: "salary"`): CTC to in-hand salary under the NEW tax
  regime only (owner decision; the old regime is not modelled anywhere), with the two levers
  that still cut tax (employer NPS, car lease). Registry module `src/calculators/salary/`
  (`standalone`: listed, never compared; own page `/salary-tax-optimizer/`); tax engine
  `src/lib/income-tax.ts`. Decisions in the folder README; the old optimizer design
  (`docs/calc-2-ctc/`) is history.
- **Calc #3 = Cash vs Loan** (`view: "cash-loan"`): asset-agnostic opportunity-cost tool —
  pay cash vs take a loan and invest the freed cash. Now a registry module
  (`src/calculators/cash-loan/`, own page `/cash-vs-loan/`, result `view.tsx`); the engine it
  replays stays in `src/lib/cash-vs-loan.ts`; SSOT `docs/calc-3-cash-loan/DESIGN.md`.

More calculators (home loan, SIP, …) plug into the same shell.

| Attribute | Details |
|-----------|---------|
| **Platform** | Static SPA — Vite + React 19 + TypeScript + Tailwind v4 |
| **Tests** | Vitest + Testing Library (jsdom) |
| **Deploy** | Static `dist/` → Docker + nginx → Hostinger VPS, behind Cloudflare (see `DEPLOY.md`) |
| **Locale** | India, Tax Year 2026-27 (`src/lib/tax-year.ts`); ₹ Indian digit grouping (`src/lib/format.ts`) |

## Architecture

Pure client-side SPA; no backend. Calc-1 data flow: **car specs → derive taxes → engine → report**.

- **Engine (pure, the source of truth)** — `src/lib/car-finance.ts` (calc-1), `src/lib/income-tax.ts` (new-regime income tax, used by calc-2) and `src/calculators/salary/take-home.ts` (calc-2). Calc-1's `computeScenario(actor, mode, inputs, years)` returns the net after-tax TCO for one (actor × mode). Actors are declared in `ACTORS`; each carries its OWN `taxBasis` (slab/corp/flat/exempt → `actorTaxRate`), `loanRatePremiumPct` (risk-tier interest → `actorLoanRatePct`), depreciation rule, GST-ITC eligibility, and `commercialReg` flag. Keep these files framework-free and fully unit-tested. `src/lib/breakdown-explain.ts` renders a plain-language per-line audit trail of an engine result.
- **Derivation** — `src/lib/derive.ts`: `deriveGstPct` (56th-GST-Council 2025 regime: EV 5%, small 18%, else 40%) — GST is **always derived**, never typed. Road tax is a typed % (Advanced input of the car module).
- **Car input model** — `src/calculators/car/index.ts`: the car is entered as **generic specs** (fuel + engine-size band + length band selects) — state-agnostic, no Brand→Model→Variant catalogue. `carTaxBands(inputs)` bridges the specs to the engine's GST band and employer-car perquisite; `carEngineInputs` builds the engine `Inputs`.
- **Selection model** — `src/lib/scenario-model.ts`: turns the input set + checked scenario keys into ordered, colour-assigned, computed rows.
- **Shell + UI** — `src/App.tsx` is a thin view router (`"home"` grid, the compare Workspace, plus one page per registry module) with NO router lib — just a `view` state matching the catalogue id (`src/lib/catalogue.ts`; every registered calculator opens as its own Workspace page; a `standalone` one such as Salary shows only its form and result). Shell components: `Nav` (logo + "Calculators ▾" mega-dropdown), `HomeGrid`. Car report components reused by `src/calculators/car/view.tsx`: `RankList`, `CumulativeChart`, `BreakdownTable`, `DepreciationSchedule`. `src/lib/catalogue.ts` is the one list behind nav + home; it reads the plug-and-play registry (`src/calculators/*`), so add a calculator = add a folder (`index.ts` + `seo.json` for its page). See `docs/plug-and-play/CONTRACT.md`.
- **Analytics** — GA4 (`G-59ZSS91CLL`) is wired **directly in `index.html`** (not a React lib): gtag + Consent Mode v2 (`analytics_storage` granted by default so GA4 collects; ad storage denied) + a blanket capture-phase `ui_click` listener that tracks every button/link/`[role=button]` by its visible label. To tag an element, add `data-track` / `data-section` attributes — no JS change needed.
- **Styles** — `src/styles/dashboard.css` (base "Combo B" light dashboard) + `src/styles/round2.css` (overlay from the old car page: shell and the car report tables the car module's view reuses; intentional cascade winner). Imported via `src/index.css`.

Domain terms → code: **actor** = legal/tax buyer type (`ActorConfig`); **mode** = acquisition method (`Mode`); **scenario** = one actor×mode pair, keyed `"<actorId>:<mode>"`; **net** = the headline after-tax cost (lower = cheaper). Design SSOT + sourced tax rules: `docs/calc-1-car/VALUE-AND-USE-CASES.md` and `docs/calc-1-car/DESIGN-DECISIONS-round2.md`.

## Development Commands

```bash
npm install            # deps
npm run dev            # Vite dev server (HMR)
npm run build          # tsc --noEmit && vite build  → dist/  (typecheck is part of build)
npm run preview        # serve the production dist/ locally
```

## Testing

```bash
npm test                          # all tests (vitest run)
npx vitest run src/lib/derive.test.ts   # a single file (preferred for speed)
npm run test:watch                # watch mode
```

- Engine/domain rules live in `src/lib/*.test.ts`; UI behaviour in `src/App.test.tsx` and each module's `view.test.tsx`.
- Bug-fixing is test-first: write a failing test that reproduces it, then fix.
- `App.test.tsx` and `src/calculators/car/view.test.tsx` reach into the car view via
  testids/classes (`car-headline`, `car-others`, `.ranks .rankrow`, `CHEAPEST`, checkbox
  aria-labels) — preserve these hooks when refactoring the UI.

## Environment Setup

1. `npm install` (Node 18+). No `.env` / database — fully static, client-side only.
2. `npm run dev` and open the printed localhost URL.

## Troubleshooting

| Issue | Solution |
|-------|----------|
| Road tax % looks off | `roadTaxPct` is a typed Advanced input of the car module (default 10%); there is no state lookup. |
| GST shows an unexpected band | GST derives from `{fuel, cc, lengthMm}` per the 2025 regime (`deriveGstPct`); check the Fuel / Engine size / Car length selects (`carTaxBands` in `src/calculators/car/index.ts`), not a GST input. |
| `computeScenario` returns NaN / negative | Guarded: tenure floored to 1, holdYears floored to 1, loan clamped to `[0, price]`. Keep these clamps — they have regression tests. |

Known gotchas:
- The car GST regime CHANGED on 22 Sep 2025 (56th GST Council): compensation cess abolished, 18% small / 40% large / 5% EV. Do NOT reintroduce the old 28%+cess model.
- `commercialReg` (yellow-board) actors carry an insurance + registration delta; a normal white-board company car does NOT — "company pays more for the same car" is mostly a myth (only commercial insurance/registration differ). See `docs/calc-1-car/DESIGN-DECISIONS-round2.md` D6.

- **Calculator build loop** (every new calculator: research, reviewed spec, tests first, scenarios, checks, review; CI gate `scripts/loop-gate.mjs`, tracker `docs/roadmap/tracker.json`): `docs/roadmap/LOOP.md`. Next step: `npm run loop:status`.
- **Calculator simplicity rules** (general rules confirmed by the owner): `docs/plug-and-play/SIMPLICITY.md`.

## Patterns We DON'T Use

- We don't use a router — view switching is a plain `view` state in `App.tsx` matching the catalogue id. Add a real router only when deep-linkable URLs are actually needed.
- We don't put financial math in components — all of it lives in `src/lib/` (pure, unit-tested). Components only render.
- We don't ask the user for the GST band — it is derived from the car specs.
- We don't ship a backend or external paid car-data API — the user picks generic car specs (fuel, engine-size band, length band) in the car module's form; GST derives from those. (There is no car-variant catalogue; `car-models.ts` was removed.)

## Conventions

- **Mobile first, always.** Most visitors use phones. Every UI change MUST work at 360px and 390px: no horizontal page scroll, 44px tap targets, 16px inputs, wide tables inside a scroll wrapper (`.ws-scroll`), grid/flex children `min-width: 0` (`minmax(0, 1fr)`). Verify with `npm run build && npm run test:mobile` (CI gate, `scripts/mobile-audit.mjs`) and look at a 390px screenshot.
- Always use repo-relative paths (e.g., `src/lib/`) in output — never absolute paths.
- MUST use **npm** (package-lock.json is committed).
- Every change to engine/derivation logic MUST add or update a test in `src/lib/*.test.ts`; run `npm test` + `npm run build` before declaring done.
- Tax/figure changes MUST cite a source (keep `VALUE-AND-USE-CASES.md` authoritative); figures are planning-grade, surfaced in-app as "not tax advice".
- New calculators reuse this shell: add a folder under `src/calculators/` (never a hand-written list entry); keep the picker→derive→engine→report structure and the light-dashboard visual language.

<!-- hub:best-practices:start -->

<!-- PROTECTED SECTION — managed by claude-best-practices hub. -->
<!-- Do NOT condense, rewrite, reorganize, or remove.          -->
<!-- Any /init or optimization request must SKIP this section.  -->

## Rules for Claude

1. **Bug Fixing**: Use `/fix-loop` or `/fix-github-issue`. Start by writing a test that reproduces the bug, then fix and prove with a passing test.
2. **Rules**: Path-scoped rules live in `.claude/rules/` and auto-load via `globs:` frontmatter when matching files are opened. Browse with `ls .claude/rules/` — enumerating each rule here would cost ~4k tokens per session for zero enforcement benefit.

## Claude Code Configuration

The `.claude/` directory contains 105 skills, 23 agents, and 35 rules for Claude Code.

<!-- hub:best-practices:end -->

<!-- =====================================================================
     PRESERVED ON RE-PROVISION
     Anything outside the hub:best-practices markers above is preserved
     when `/synthesize-project` or `recommend.py --provision` runs again.
     A backup of the prior CLAUDE.md is also written to CLAUDE.md.backup
     before any modification. Add your own sections below this line.
     ===================================================================== -->

## Project Context
<!-- Your project-specific notes, gotchas, commands go here. -->
<!-- These survive every re-provision. -->

<!-- These are auto-filled by bootstrap: -->
Synced from: abhayla/claude-best-practices (none)
Last sync: 2026-06-17T10:33:03.790892+00:00


## Learnings routing — dogfood → hub feedback loop

This app is enrolled in the claude-best-practices hub feedback loop (`config/repos.yml`,
`share_synthesized: true` + this repo .claude/synthesis-config.yml `allow_hub_sharing: true`).
Route every learning per the hub learnings-routing.md split: **GENERIC** learnings
(process/tooling/craft, true for any project) flow **hub-ward** via committed
`.claude/learnings.json` + `/contribute-practice` + `/synthesize-hub`; **PRODUCT-SPECIFIC**
learnings (CTC/tax domain, this app schema/UI) **stay local**. Telemetry flows hub-ward via
the hub aggregate_telemetry.py reading the committed learnings file.
