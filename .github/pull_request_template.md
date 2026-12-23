## Why

## What

## Test plan
- [ ] `npm test` and `npm run build` pass
- [ ] **Mobile friendly**: checked at 360px and 390px; `npm run build && npm run test:mobile` passes (no horizontal scroll, 44px tap targets, 16px inputs, readable text)
- [ ] Calculator changes follow `docs/plug-and-play/CONTRACT.md` (shared components, no per-calculator hacks)

## New calculator? Build loop (docs/roadmap/LOOP.md section 4). Tick a box only when its evidence file is in the PR; the loop gate checks.
- [ ] 1. Research: 3 real calculators, fields, sample outputs (`research.md`)
- [ ] 2. Spec: every field's behaviour and the scenario list (`spec.md`)
- [ ] 3. Spec review by a fresh reviewer, PASS (`spec-review.md`)
- [ ] 4. Tests first, with their failing run (`<id>.test.ts`, `red-run.txt`)
- [ ] 5. Implemented (`index.ts`, `README.md`, `seo.json`)
- [ ] 6. Reference cases pass
- [ ] 7. All scenarios run in compute, page and Compare (`scenarios.json`)
- [ ] 8. Comparison check (`comparison.md`)
- [ ] 9. Site checklist, 13 rows PASS (`site-checklist.md`)
- [ ] 10. User-friendly check, U1 to U9 (`usability.md`)
- [ ] 11. Second fresh review, no open High or Medium (`review.md`)
(Step 12 is this PR. Update your own `docs/roadmap/progress/<id>.json` only.)
