# Calculator #1 — Build Retrospective (learnings by stage)

From the dogfood build (2026-06-17). ✅ = fixed this session · 📌 = tracked follow-up.
Generic learnings also live in the hub `.claude/tasks/lessons.md`.

## 1. Requirements / BA
- ✅ Research the domain BEFORE asking; never ask on an unverified premise (engineering-roles v1.1.0).
- ✅ One question per turn, each with a recommended option + why alternatives are weaker; sequence on prior answers.
- ✅ BA analysis-completeness: surface value-over-time / who-benefits views, not just point-in-time totals.

## 2. Design / UI-UX
- ✅ UI needs the most iteration — offer multiple distinct options + combinations; let the user drive look (font/colors).
- ✅ Show a sample UI and gate on approval (G1) before building.

## 3. Build / Development
- ✅ Stack KISS (Vite over Next for a single client-side tool).
- ✅ TDD the domain-critical math first (engine before UI).
- 📌 Repo hygiene at init: .gitattributes (LF), screenshot tool output dir inside the repo, kill dev servers.
- 📌 Offer a rigorous NPV opportunity-cost mode, not only the simplified model.

## 4. Test / Verification
- 📌 Run the FULL suite before declaring green / before push — a red PR (#88) merged = recurrence; fix = deterministic pre-push gate.
- ✅ Supervisor verification: reproduce build+tests + drive the running app + screenshot (don't trust the doer).
- ✅ Verify before claiming (mis-diagnosed a "silent-skip" before checking).
- 📌 New patterns need an eval (/skill-evaluator) before "done".

## 5. Deploy / Ops
- ✅ Prepare deploy artifacts (Dockerfile/nginx) as reversible prep; actual deploy gated (G3 + VPS creds).
- 📌 Finish the dogfood feedback wiring (GitHub remote + repos.yml enrollment) — gate BLOCKED at 3/5 green.

## 6. Cross-cutting (Process / Git / Self-improvement)
- ✅ Routine git landing is autonomous (merge own green PR); decide-don't-ask; less over-ask / narrate-and-stop.
- 📌 Branch protection: required checks so a red PR cannot merge.
- 📌 Provisioning closure: re-tier pipeline-critical rules as must-have / a "pipeline-closure" group.
- 🔑 Meta-lesson: deterministic gates beat written lessons (the repeated red-merge proves it).
