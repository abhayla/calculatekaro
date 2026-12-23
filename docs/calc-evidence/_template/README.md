# Evidence template
Copy these files to `docs/calc-evidence/<id>/` as you reach each step (docs/roadmap/LOOP.md section 4). `scenarios.json` is written by the runner, not by hand:
`{ "codeTree": "<git rev-parse HEAD:src/calculators/<id>>", "results": [ { "id": "S1", "place": "compute|page|compare", "asserted": "what was checked", "result": "pass" } ] }`
`red-run.txt` is written by `npm run loop:red -- <id>`.
The gate (scripts/loop-gate.mjs) reads these formats exactly.
