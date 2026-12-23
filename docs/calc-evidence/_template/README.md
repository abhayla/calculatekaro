# Evidence template
Copy these files to `docs/calc-evidence/<id>/` as you reach each step (docs/roadmap/LOOP.md section 4). `scenarios.json` is written by the runner, not by hand:
`{ "codeTree": "<git rev-parse HEAD:src/calculators/<id>>", "results": [ { "id": "S1", "place": "compute|page|compare", "asserted": "what was checked", "result": "pass" } ] }`
`red-run.txt` is written by `npm run loop:red -- <id>`.
The gate (scripts/loop-gate.mjs) reads these formats exactly.

`scenario-pages.json` (written by hand at step 7, before running the runner) gives, for each scenario ID in the spec, the field values to type and the text that must show: `{ "S1": { "inputs": { "<fieldKey>": 5000000 }, "expect": ["text on the own page"], "expectCompare": ["text in Compare"] } }` (`inputs` may be partial; the rest are defaults). Run `npm run build && npm run scenarios -- <id>` after committing; it also runs the scenario matrix and the saved-reference test for the calculator, saves 390px screenshots in `screens/`, and writes `scenarios.json`.
A new calculator also needs its own saved reference file: `UPDATE_GOLDEN=1 npx vitest run src/calculators/core/golden.test.ts`, then add the ledger line it asks for to `docs/calc-evidence/golden-changes.md` (`- <id> <hash> <date> <reason>`).
