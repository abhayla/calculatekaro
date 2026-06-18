# Calculator #1 (Car) — Round-2 Build Summary

**Status: built, tested, independently reviewed (FIX-FIRST applied), build green on branch
`feat/calc-1-round2-feedback`.** Awaiting owner **G2** acceptance + **deploy go-ahead**
(the one irreversible step) to ship to `calculatekaro.in`.

Round-2 = owner feedback on the live v2 (see `FEEDBACK-round1.md`), researched
(`web research`, 25 sources), decided (`DESIGN-DECISIONS-round2.md`), G1-mockup approved
(`mockup-round2-desktop.png`; nav = options 3+4), then built TDD-first.

## What changed (vs live v2)
1. **Multi-calculator shell** — `CalculateKaro` home-grid landing + "Calculators ▾"
   mega-dropdown nav; view-state routing (no router). Reusable for all future calculators.
2. **Dropped the user-facing "v2"** — title is just "Car Buy Calculator".
3. **Car model picker** — Brand → Model → Variant (+ manual "Other") auto-fills price.
4. **Derived GST** — 56th-GST-Council 2025 regime (cess abolished; 18 / 40 / 5 EV), from
   fuel + segment. **Corrects a real bug**: the live app predated this regime.
5. **Derived road tax** — per-state tables (MH/KA/DL/TN/Other), band-by-price; EV exemptions.
   Re-derived on manual price edits (review fix).
6. **Per-actor tax rate** — each actor uses its own basis (slab / corp 25.17% / flat 30% /
   exempt), not one global field.
7. **Per-actor interest** — risk-tier premium over the base rate (salaried base; business +).
8. **"Company pays more" — honest model** — same ex-showroom/GST; only commercial
   (yellow-board) actors carry an insurance + registration delta. White-board company = none.
9. **UI** — input panel moved to the top; all sections collapsible (breakdown collapsed by
   default); scenario cards show each actor's own tax + interest + flags.

## Quality trail
- **67 tests** (engine + derivation + catalogue + car-selection + UI), `tsc` + `vite build`
  clean, built app screenshot matches the G1 mockup (`build/built-round2-desktop.png`).
- **Independent code review** (separate agent) → FIX-FIRST: the HIGH road-tax-stale-on-
  manual-price bug + a latent variant-desync were fixed test-first; boundary-condition and
  golden-car tests added; a tautological assertion corrected.

## What's next (needs owner)
1. **G2** — review the running app (`npm run dev`), accept or request tweaks.
2. **Deploy** — go-ahead to ship the branch to production (`calculatekaro.in`, per `DEPLOY.md`):
   merge → build → docker image → nginx on the VPS → post-deploy `curl` smoke check.

## Known simplifications (planning-grade, flagged in-app)
Curated ~42-car catalogue (not a live API); flat on-road fees buffer; commercial delta not
applied to lease; states limited to MH/KA/DL/TN + Other. All documented; none affect the
per-actor tax math the product exists to compute.
