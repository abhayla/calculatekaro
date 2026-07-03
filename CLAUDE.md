# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

**CalculateKaro** (`calculatekaro.in`) — a website of India personal-finance calculators.
**Calculator #1 = Car Buy Calculator**: a net-after-tax Total-Cost-of-Ownership (TCO)
comparator showing how the real cost of the *same* car differs by buyer type (salaried,
self-employed, company, hire/transport, …) × financing mode (loan / cash / lease / CTC).
More calculators (home loan, SIP, income tax, …) plug into the same shell — this calculator
is the reference standard for UI/UX and build process for all future ones.

| Attribute | Details |
|-----------|---------|
| **Platform** | Static SPA — Vite + React 19 + TypeScript + Tailwind v4 |
| **Tests** | Vitest + Testing Library (jsdom) |
| **Deploy** | Static `dist/` → Docker + nginx → Hostinger VPS, behind Cloudflare (see `DEPLOY.md`) |
| **Locale** | India, FY 2025-26; ₹ Indian digit grouping (`src/lib/format.ts`) |

## Architecture

Pure client-side SPA; no backend. Data flows: **car picker → derive taxes → engine → report**.

- **Engine (pure, the source of truth)** — `src/lib/car-finance.ts`. `computeScenario(actor, mode, inputs, years)` returns the net after-tax TCO for one (actor × mode). Actors are declared in `ACTORS`; each carries its OWN `taxBasis` (slab/corp/flat/exempt → `actorTaxRate`), `loanRatePremiumPct` (risk-tier interest → `actorLoanRatePct`), depreciation rule, GST-ITC eligibility, and `commercialReg` flag. Keep this file framework-free and fully unit-tested.
- **Derivation** — `src/lib/derive.ts`: `deriveGstPct` (56th-GST-Council 2025 regime: EV 5%, small 18%, else 40%) and `deriveRoadTaxPct` (per-state tables). The user never types a GST band or road-tax %.
- **Car catalogue** — `src/lib/car-models.ts`: curated ~42 popular India variants for the Brand→Model→Variant picker (+ a manual "Other" fallback). `src/lib/car-selection.ts` bridges a picked car to engine `Inputs` (`deriveInputsFromCar`, `roadTaxForPrice`).
- **Selection model** — `src/lib/scenario-model.ts`: turns the input set + checked scenario keys into ordered, colour-assigned, computed rows.
- **Shell + UI** — `src/App.tsx` holds state and does view routing (`"home"` grid landing ↔ `"car"` calculator) with NO router (just a `view` state). `src/components/`: `Nav` (logo + "Calculators ▾" mega-dropdown), `HomeGrid`, `CarPicker`, `InputPanel` (top, collapsible), `ScenarioSelector`, `KpiTiles`, `RankList`, `ScenarioCards`, `CumulativeChart`, `BreakdownTable`. `src/lib/calculators.ts` is the catalogue powering nav + home grid (add a calculator = one entry + its view).
- **Styles** — `src/styles/dashboard.css` (base "Combo B" light dashboard) + `src/styles/round2.css` (overlay: shell, top layout, collapsible sections; intentional cascade winner). Imported via `src/index.css`.

Domain terms → code: **actor** = legal/tax buyer type (`ActorConfig`); **mode** = acquisition method (`Mode`); **scenario** = one actor×mode pair, keyed `"<actorId>:<mode>"`; **net** = the headline after-tax cost (lower = cheaper). Design SSOT + sourced tax rules: `docs/calc-1-car/VALUE-AND-USE-CASES.md` and `DESIGN-DECISIONS-round2.md`.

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

- Engine/domain rules live in `src/lib/*.test.ts`; UI behaviour in `src/App.test.tsx`.
- Bug-fixing is test-first: write a failing test that reproduces it, then fix.
- The `App.test.tsx` reaches into component internals via testids/classes
  (`kpi-cmp`, `pill-count`, `#ranks .rankrow`, `.scard.win`, `★ BEST`, checkbox
  aria-labels, `Car price`) — preserve these hooks when refactoring the UI.

## Environment Setup

1. `npm install` (Node 18+). No `.env` / database — fully static, client-side only.
2. `npm run dev` and open the printed localhost URL.

## Troubleshooting

| Issue | Solution |
|-------|----------|
| Numbers look wrong after editing the ex-showroom price | Road tax is **band-by-price** and is re-derived via `onPriceChange` (App.tsx) — edit price through that path, never a bare `{price}` patch, or road tax goes stale (fixed round-2). |
| GST shows an unexpected band | GST derives from `{fuel, cc, lengthMm}` per the 2025 regime (`deriveGstPct`); check the car's specs in `car-models.ts`, not a GST input. |
| `computeScenario` returns NaN / negative | Guarded: tenure floored to 1, holdYears floored to 1, loan clamped to `[0, price]`. Keep these clamps — they have regression tests. |

Known gotchas:
- The car GST regime CHANGED on 22 Sep 2025 (56th GST Council): compensation cess abolished, 18% small / 40% large / 5% EV. Do NOT reintroduce the old 28%+cess model.
- `commercialReg` (yellow-board) actors carry an insurance + registration delta; a normal white-board company car does NOT — "company pays more for the same car" is mostly a myth (only commercial insurance/registration differ). See `DESIGN-DECISIONS-round2.md` D6.

## Patterns We DON'T Use

- We don't use a router — view switching is a plain `view` state in `App.tsx` (home grid ↔ calculator). Add a real router only when deep-linkable URLs are actually needed.
- We don't put financial math in components — all of it lives in `src/lib/` (pure, unit-tested). Components only render.
- We don't ask the user for GST band / road-tax % — they are derived from the car + state.
- We don't ship a backend or external paid car-data API in v1 — the curated `car-models.ts` catalogue is the data source (refresh quarterly).

## Conventions

- Always use repo-relative paths (e.g., `src/lib/`) in output — never absolute paths.
- MUST use **npm** (package-lock.json is committed).
- Every change to engine/derivation logic MUST add or update a test in `src/lib/*.test.ts`; run `npm test` + `npm run build` before declaring done.
- Tax/figure changes MUST cite a source (keep `VALUE-AND-USE-CASES.md` authoritative); figures are planning-grade, surfaced in-app as "not tax advice".
- New calculators reuse this shell: add an entry to `src/lib/calculators.ts` + a view; keep the picker→derive→engine→report structure and the light-dashboard visual language.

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
