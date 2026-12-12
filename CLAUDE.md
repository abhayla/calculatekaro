# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

**CalculateKaro** (`calculatekaro.in`) — a website of India personal-finance calculators.
Car, Salary and Cash vs Loan below still have hand-built pages; FD, SIP and the pre-leased apartment are registry modules (`src/calculators/*`, listed via `src/lib/catalogue.ts`). Unbuilt calculators are never listed:
- **Calc #1 = Car Buy Calculator** (`view: "car"`): a net-after-tax Total-Cost-of-Ownership
  (TCO) comparator showing how the real cost of the *same* car differs by buyer type
  (salaried, self-employed, company, hire/transport, …) × financing mode (loan / cash /
  lease / CTC). This is the **reference standard** for UI/UX and build process.
- **Calc #2 = Salary & Tax Optimizer** (`view: "salary"`): decomposes a CTC into take-home
  vs employer-borne, computes tax under old vs new regime, and solves the tax-optimal
  allocation. Engine `src/lib/ctc-tax.ts`; UI `src/components/CtcCalculator.tsx`; styles
  `src/styles/ctc.css`; SSOT `docs/calc-2-ctc/VALUE-AND-USE-CASES.md`.
- **Calc #3 = Cash vs Loan** (`view: "cash-loan"`): asset-agnostic opportunity-cost tool —
  pay cash vs take a loan and invest the freed cash. Fair same-outlay model (cash invests
  the EMI as a SIP; loan invests the freed lump), asset-class-derived return + gain-tax,
  headline verdict + ₹ delta + break-even. Engine `src/lib/cash-vs-loan.ts`; UI
  `src/components/CashLoanCalculator.tsx`; styles `src/styles/cash-loan.css`; SSOT
  `docs/calc-3-cash-loan/DESIGN.md`.

More calculators (home loan, SIP, …) plug into the same shell.

| Attribute | Details |
|-----------|---------|
| **Platform** | Static SPA — Vite + React 19 + TypeScript + Tailwind v4 |
| **Tests** | Vitest + Testing Library (jsdom) |
| **Deploy** | Static `dist/` → Docker + nginx → Hostinger VPS, behind Cloudflare (see `DEPLOY.md`) |
| **Locale** | India, FY 2025-26; ₹ Indian digit grouping (`src/lib/format.ts`) |

## Architecture

Pure client-side SPA; no backend. Calc-1 data flow: **car specs → derive taxes → engine → report**.

- **Engine (pure, the source of truth)** — `src/lib/car-finance.ts` (calc-1) and `src/lib/ctc-tax.ts` (calc-2). Calc-1's `computeScenario(actor, mode, inputs, years)` returns the net after-tax TCO for one (actor × mode). Actors are declared in `ACTORS`; each carries its OWN `taxBasis` (slab/corp/flat/exempt → `actorTaxRate`), `loanRatePremiumPct` (risk-tier interest → `actorLoanRatePct`), depreciation rule, GST-ITC eligibility, and `commercialReg` flag. Keep these files framework-free and fully unit-tested. `src/lib/breakdown-explain.ts` renders a plain-language per-line audit trail of an engine result.
- **Derivation** — `src/lib/derive.ts`: `deriveGstPct` (56th-GST-Council 2025 regime: EV 5%, small 18%, else 40%) — GST is **always derived**, never typed. `roadTaxRefPct(state)` returns a per-state **reference** the UI uses to *pre-fill* road tax %, which then stays an editable input; `onRoadPrice(...)` computes the on-road total.
- **Car input model** — `src/lib/car-selection.ts`: the car is entered as **generic specs** (fuel + engine cc + length in mm) via `CarSpecs.tsx` — state-agnostic, no Brand→Model→Variant catalogue. `deriveInputsFromCar(sel)` bridges the specs to engine `Inputs` (currently just the GST band). (The old `car-models.ts` variant catalogue was removed.)
- **Selection model** — `src/lib/scenario-model.ts`: turns the input set + checked scenario keys into ordered, colour-assigned, computed rows.
- **Shell + UI** — `src/App.tsx` is a thin view router (`"home"` grid ↔ `"car"` ↔ `"salary"` ↔ `"cash-loan"`) with NO router lib — just a `view` state matching the catalogue id (`src/lib/catalogue.ts`; any registered calculator without a hand-built page opens as its own Workspace page). Each calculator owns its own state: `CarCalculator.tsx` (calc-1), `CtcCalculator.tsx` (calc-2), `CashLoanCalculator.tsx` (calc-3). Calc-1 components: `Nav` (logo + "Calculators ▾" mega-dropdown), `HomeGrid`, `CarSpecs`, `InputPanel`, `ScenarioSelector`, `KpiTiles`, `RankList`, `ScenarioCards`, `CumulativeChart`, `BreakdownTable`, `DepreciationSchedule`. `src/lib/catalogue.ts` is the one list behind nav + home; it reads the plug-and-play registry (`src/calculators/*`), so add a calculator = add a folder (`index.ts` + `seo.json` for its page). See `docs/plug-and-play/CONTRACT.md`.
- **Analytics** — GA4 (`G-59ZSS91CLL`) is wired **directly in `index.html`** (not a React lib): gtag + Consent Mode v2 (`analytics_storage` granted by default so GA4 collects; ad storage denied) + a blanket capture-phase `ui_click` listener that tracks every button/link/`[role=button]` by its visible label. To tag an element, add `data-track` / `data-section` attributes — no JS change needed.
- **Styles** — `src/styles/dashboard.css` (base "Combo B" light dashboard) + `src/styles/round2.css` (calc-1 overlay: shell, top layout, collapsible sections; intentional cascade winner) + `src/styles/ctc.css` (calc-2). Imported via `src/index.css`.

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
| Road tax % looks off after picking a state | Selecting a state only **pre-fills** `roadTaxPct` via `roadTaxRefPct(state)` (a reference), then it's a free editable input — it does NOT re-derive on price changes. Edit the % directly in `CarSpecs.tsx`. |
| GST shows an unexpected band | GST derives from `{fuel, cc, lengthMm}` per the 2025 regime (`deriveGstPct`); check the entered car specs (fuel/cc/length) in `CarSpecs.tsx` / `car-selection.ts`, not a GST input. |
| `computeScenario` returns NaN / negative | Guarded: tenure floored to 1, holdYears floored to 1, loan clamped to `[0, price]`. Keep these clamps — they have regression tests. |

Known gotchas:
- The car GST regime CHANGED on 22 Sep 2025 (56th GST Council): compensation cess abolished, 18% small / 40% large / 5% EV. Do NOT reintroduce the old 28%+cess model.
- `commercialReg` (yellow-board) actors carry an insurance + registration delta; a normal white-board company car does NOT — "company pays more for the same car" is mostly a myth (only commercial insurance/registration differ). See `docs/calc-1-car/DESIGN-DECISIONS-round2.md` D6.

## Patterns We DON'T Use

- We don't use a router — view switching is a plain `view` state in `App.tsx` (`home` ↔ `car` ↔ `salary` ↔ `cash-loan`). Add a real router only when deep-linkable URLs are actually needed.
- We don't put financial math in components — all of it lives in `src/lib/` (pure, unit-tested). Components only render.
- We don't ask the user for GST band / road-tax % — they are derived from the car + state.
- We don't ship a backend or external paid car-data API — the user enters generic car specs (fuel/cc/length) in `CarSpecs.tsx`; GST + a road-tax reference derive from those. (There is no car-variant catalogue; `car-models.ts` was removed.)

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
