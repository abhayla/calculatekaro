# Calc-2 Salary & Tax Optimizer — Redesign initiative (owner feedback 2026-06-19)

Owner reviewed the LIVE UI and rejected it as not user-friendly. Chose: **competitive UX
research → NEW G1 mockups (owner approves) → build → verify → deploy.** Correctness, SEO, and
the provenance HTML proceed autonomously. Design is the owner's only gate.

## Punch-list (grounded in `src/components/CtcCalculator.tsx`)

| # | Item | Type | Finding / fix | Gate |
|---|---|---|---|---|
| 1 | HRA when you own a home | domain | **Math already correct** — `annualRent=0` when "own home" → HRA exempt 0; and New wins at ₹45L so HRA never applies. Issue is UX clarity only. | auto |
| 2 | "Optimal structure" shows only NPS | transparency | In New regime NPS 80CCD(2) is the ONLY lever; the other 6 are Old-only. Must EXPLAIN this inline, not hide it. | G1 (layout) |
| 3 | "Levers engaged 1 of 7" vs "10 levers" vs 8 cards | transparency | Unify the count; show every lever + state + why. | G1 |
| 4 | Optimize grays levers, no explanation | transparency | Label each inactive lever ("Old-regime-only — inactive because New wins"). | G1 |
| 5 | Explore shows only 4 of the levers | transparency | Explore must expose the SAME full lever set as Optimize. | G1 + build |
| 6 | Old-vs-New table lumps 5 levers in 1 row | live | Row per lever; update live with Explore. | G1 + build |
| 7 | "Where savings come from" ignores Explore tweaks | live | React live to the sliders (not always the optimum). | build |
| 8 | HR memo too prominent | de-emphasis | Collapse by default, low-prominence, drop from headline subtitle. | G1 |
| 9 | "Look at other websites, improve" | competitive UX | Research ClearTax/Groww/INDmoney/ET Money/Quicko; improve on them. | research → G1 |
| 10 | No direct URL / not searchable | SEO | App routing is React state — no real URL. Add real route (e.g. `/salary-tax-optimizer`) + nginx SPA fallback + prerendered per-page title/meta/JSON-LD + sitemap. | auto (build) |
| 11 | Plan + work via defined workflows | process | This plan + SDLC workflows. | — |
| 12 | HTML provenance report per workflow | deliverable | Use `/provenance-report` → self-contained HTML into the calculator repo. | auto |

## Sequence
1. Competitive UX research (web) → design directions.
2. Produce 2-3 redesigned G1 mockups (all levers visible+explained, live regime/savings, de-emphasized memo) → **owner approves**.
3. Build: engine tweaks (live Explore wiring, per-lever attribution) + redesigned `CtcCalculator` + real routing/SEO.
4. Verify (tests + tsc + build + independent review + live UI drive) → deploy → re-verify on prod.
5. Provenance HTML + handoff.

## Acceptance
Every lever visible with state+reason in both modes; regime table + savings react live to Explore;
HRA clearly tied to renting; memo optional/low-key; the optimizer has its own searchable URL with
per-page SEO; owner-approved redesign; verified live on calculatekaro.in.
