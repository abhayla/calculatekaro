import { describe, expect, it } from "vitest";
import { loadTracker } from "./loop-tracker.mjs";
import {
  checkCommitOrder, checkScenarioTests, checkComparison, checkFinalReview, checkPrBoxes, checkRedRun, checkResearch, checkReview, checkReadyForReview,
  checkScenarios, touchedCalculatorIds, evidenceRefreshIds, checkSiteChecklist, checkSkipAhead, checkSpec, checkTestSource, checkTrackerChange,
  checkUsability, guardViolations, scenarioIds, sha256, testNames,
} from "./loop-gate-checks.mjs";

const SPEC = `## Fields\n## Formula\n## Cashflows and timeline\n## Year by month table\n## Out of scope\n## Scenarios\n- S1: a\n- S2: b\n- S3: c\n- S4: d\n- S5: e\n`;
const commit = (...files) => ({ files });

describe("research", () => {
  const ok = "## Sources\nhttps://a.com https://www.b.com https://c.org 2026-12-23\n## Fields\n## Sample inputs and outputs\n## Rules and rates\n## Search titles\n## Differences\n";
  it("passes with 3 sites, a date and every heading", () => expect(checkResearch(ok)).toEqual([]));
  it("fails with two sites", () => expect(checkResearch(ok.replace("https://c.org", "https://a.com/x")).join()).toMatch(/at least 3/));
  it("fails without a date or heading", () => {
    expect(checkResearch(ok.replace("2026-12-23", "")).join()).toMatch(/date/);
    expect(checkResearch(ok.replace("## Differences", "")).join()).toMatch(/Differences/);
  });
});

describe("spec and spec review", () => {
  it("spec needs headings and 5 scenarios", () => {
    expect(checkSpec(SPEC)).toEqual([]);
    expect(scenarioIds(SPEC)).toEqual(["S1", "S2", "S3", "S4", "S5"]);
    expect(checkSpec("## Fields\n- S1\n").length).toBeGreaterThan(2);
  });
  const review = (hash) => `reviewer: fresh\nopen-findings: 0\nverdict: PASS\nspec-sha256: ${hash}\n`;
  it("passes only while the spec hash matches", () => {
    expect(checkReview(review(sha256(SPEC)), { specText: SPEC, label: "spec-review.md" })).toEqual([]);
    expect(checkReview(review(sha256(SPEC)), { specText: SPEC + "x", label: "spec-review.md" }).join()).toMatch(/spec changed/);
  });
  it("fails on open findings or a non-fresh reviewer", () => {
    expect(checkReview("reviewer: me\nopen-findings: 2\nverdict: PASS\n", { label: "r" }).length).toBe(2);
  });
  it("final review needs 3 competitor rows", () => {
    const base = "reviewer: fresh\nopen-findings: 0\nverdict: PASS\n## Side by side\n";
    expect(checkFinalReview(base + "| https://a.com | 1 | 2 | 2 |\n").join()).toMatch(/need 3/);
    expect(checkFinalReview(base + "| https://a.com |x|\n| https://b.com |x|\n| https://c.com |x|\n")).toEqual([]);
  });
});

describe("tests and red run", () => {
  const src = `it("a", () => { source: "https://x" });\nit("b", () => { source: "hand-derived: P*r" });\ntest("c", ()=>{ source: "s" });\nit('d', ()=>{ source: "s" });\nit(\`e\`, ()=>{ source: "s" });`;
  it("extracts test names", () => expect(testNames(src)).toEqual(["a", "b", "c", "d", "e"]));
  it("needs 5 sources and a hand-derived one", () => {
    expect(checkTestSource(src)).toEqual([]);
    expect(checkTestSource(src.replace("hand-derived", "site")).join()).toMatch(/hand-derived/);
    expect(checkTestSource('it("a", () => {})').join()).toMatch(/source:/);
    expect(checkTestSource(src + "\nit.skip('z', () => {})").join()).toMatch(/skip, only/);
  });
  it("every spec scenario needs a test that names it", () => {
    expect(checkScenarioTests(SPEC, ["S1 a", "S2 b", "S3 c", "S4 d", "S5 e"])).toEqual([]);
    expect(checkScenarioTests(SPEC, ["S1 a", "S2 b"]).length).toBe(3);
  });
  it("red run must have failed and name only tests that still exist", () => {
    expect(checkRedRun("RED-EXIT: 1\nTESTS: 2\n- a\n- b\n\n--- tail ---\n- Expected x\n", ["a", "b", "c"], 2)).toEqual([]);
    expect(checkRedRun("RED-EXIT: 0\nTESTS: 1\n- a\n", ["a"], 1).join()).toMatch(/non-zero/);
    expect(checkRedRun("RED-EXIT: 1\nTESTS: 1\n- gone\n", ["a"], 1).join()).toMatch(/gone or renamed/);
    expect(checkRedRun("RED-EXIT: 1\nTESTS: 1\n- a\n", ["a"]).join()).toMatch(/need at least 5/);
    expect(checkRedRun("RED-EXIT: 1\n", ["a"], 1).join()).toMatch(/lists 0/);
  });
});

describe("scenarios", () => {
  const spec = SPEC;
  const all = (result = "pass") => ["S1", "S2", "S3", "S4", "S5"].flatMap((id) => ["compute", "page", "compare"].map((place) => ({ id, place, asserted: "headline equals reference", result })));
  const json = (o) => JSON.stringify({ codeTree: "abc", results: all(), ...o });
  it("passes when every scenario ran in all three places on this code", () => expect(checkScenarios(json(), { specText: spec, codeTree: "abc" })).toEqual([]));
  it("fails on a stale code tree, a missing place or a failure", () => {
    expect(checkScenarios(json(), { specText: spec, codeTree: "zzz" }).join()).toMatch(/re-run/);
    expect(checkScenarios(json({ results: all().slice(1) }), { specText: spec, codeTree: "abc" }).join()).toMatch(/S1 has no result in compute/);
    expect(checkScenarios(json({ results: all("fail") }), { specText: spec, codeTree: "abc" }).join()).toMatch(/failed/);
    expect(checkScenarios("nope", { specText: spec, codeTree: "abc" })).toEqual(["scenarios.json is not valid JSON"]);
  });
});

describe("comparison, site checklist, usability, boxes", () => {
  it("comparison", () => {
    expect(checkComparison("## With FD\n## With four others\n## Share link\nresult: PASS\n")).toEqual([]);
    expect(checkComparison("## With FD\n").length).toBe(3);
  });
  const rows = (cell3 = "PASS") => Array.from({ length: 13 }, (_, i) => `| ${i + 1} | req | ${cell3} | evidence here |`).join("\n");
  it("site checklist needs 13 passing rows with evidence", () => {
    expect(checkSiteChecklist(rows())).toEqual([]);
    expect(checkSiteChecklist(rows("FAIL")).length).toBe(13);
    expect(checkSiteChecklist(rows().replace("| 13 |", "| x |")).join()).toMatch(/no row 13/);
  });
  const ticks = Array.from({ length: 9 }, (_, i) => `- [x] U${i + 1} thing`).join("\n");
  it("a failed or unticked user-friendly item blocks", () => {
    expect(checkUsability(ticks + "\nresult: PASS")).toEqual([]);
    expect(checkUsability(ticks.replace("- [x] U4", "- [ ] U4") + "\nresult: PASS").join()).toMatch(/U4/);
    expect(checkUsability(ticks).join()).toMatch(/result: PASS/);
  });
  it("PR boxes", () => {
    expect(checkPrBoxes("- [x] 1. a\n- [x] 2. b\n- [ ] 3. c", 2)).toEqual([]);
    expect(checkPrBoxes("- [x] 1. a\n- [ ] 2. b", 2).join()).toMatch(/box 2/);
  });
});

describe("commit order", () => {
  const ev = (id, f) => `docs/calc-evidence/${id}/${f}`;
  const good = [commit(ev("x", "research.md")), commit(ev("x", "spec.md"), ev("x", "spec-review.md")), commit("src/calculators/x/x.test.ts", ev("x", "red-run.txt")), commit("src/calculators/x/index.ts")];
  it("accepts research, spec+review, tests+red, code", () => expect(checkCommitOrder(good, "x")).toEqual([]));
  it("rejects code with the tests", () => expect(checkCommitOrder([good[0], good[1], commit("src/calculators/x/x.test.ts", "src/calculators/x/index.ts")], "x").join()).toMatch(/before \(or together/));
  it("rejects tests before or with the spec review", () => expect(checkCommitOrder([good[0], commit(ev("x", "spec.md"), ev("x", "spec-review.md"), "src/calculators/x/x.test.ts")], "x").join()).toMatch(/spec review must come first/));
  it("rejects tests without any spec review and code without tests", () => {
    expect(checkCommitOrder([commit("src/calculators/x/x.test.ts")], "x").join()).toMatch(/no spec-review/);
    expect(checkCommitOrder([commit("src/calculators/x/index.ts")], "x").join()).toMatch(/no test file/);
  });
  it("rejects spec before research", () => expect(checkCommitOrder([commit(ev("x", "spec.md")), commit(ev("x", "research.md"))], "x").join()).toMatch(/before research/));
});

describe("tracker rules", () => {
  const rows = () => [
    { id: "a", rank: 1, kind: "build", status: "merged" },
    { id: "b", rank: 2, kind: "build", status: "not_started" },
    { id: "c", rank: 3, kind: "build", status: "not_started" },
    { id: "d", rank: 4, kind: "skip", status: "skipped" },
  ];
  const with_ = (id, patch) => rows().map((r) => (r.id === id ? { ...r, ...patch } : r));
  it("lets a PR move only its own row to in_progress or merged", () => {
    expect(checkTrackerChange(rows(), with_("b", { status: "in_progress", step: 3 }), ["b"])).toEqual([]);
    expect(checkTrackerChange(rows(), with_("c", { status: "merged" }), ["b"]).join()).toMatch(/does not build it/);
    expect(checkTrackerChange(rows(), with_("b", { status: "live" }), ["b"]).join()).toMatch(/only set status/);
    expect(checkTrackerChange(rows(), with_("b", { rank: 9, status: "merged" }), ["b"]).join()).toMatch(/"rank" may not/);
  });
  it("cannot reopen a merged row, delete or invent rows, or write live by hand", () => {
    expect(checkTrackerChange(rows(), with_("a", { status: "in_progress", step: 1 }), ["a"]).join()).toMatch(/cannot be reopened/);
    expect(checkTrackerChange(rows(), rows().slice(1), []).join()).toMatch(/deleted/);
    expect(checkTrackerChange(rows(), [...rows(), { id: "z" }], []).join()).toMatch(/is new/);
  });
  it("a PR can never set or clear blocked (blocked.json is Abhay's)", () => {
    expect(checkTrackerChange(rows(), with_("c", { status: "blocked" }), ["b"]).join()).toMatch(/blocked.json/);
    expect(checkTrackerChange(with_("b", { status: "blocked" }), with_("b", { status: "in_progress", step: 1 }), ["b"]).join()).toMatch(/blocked.json/);
  });
  it("steps only go forward; live is a tracker-only change with a date", () => {
    const base = with_("b", { status: "in_progress", step: 5 });
    expect(checkTrackerChange(base, with_("b", { status: "in_progress", step: 3 }), ["b"]).join()).toMatch(/backwards/);
    expect(checkTrackerChange(rows(), with_("a", { status: "live", liveOn: "2027-01-02" }), [])).toEqual([]);
    expect(checkTrackerChange(rows(), with_("a", { status: "live" }), []).join()).toMatch(/does not build it/);
    expect(checkTrackerChange(rows(), with_("a", { status: "live", liveOn: "2027-01-02" }), ["b"]).join()).toMatch(/does not build it/);
  });
  it("a progress file of a live row is not counted as building that calculator", () => {
    const files = ["docs/roadmap/progress/a.json", "docs/roadmap/progress/b.json"];
    expect([...touchedCalculatorIds(files, new Set(["a", "b"]))]).toEqual([]);
    expect([...touchedCalculatorIds(files, new Set(["a"]))]).toEqual(["b"]);
    expect([...touchedCalculatorIds(["src/calculators/a/index.ts"], new Set(["a"]))]).toEqual(["a"]);
  });
  it("an evidence refresh is only scenarios.json and screens of merged or live calculators", () => {
    const rs = [{ id: "a", status: "merged" }, { id: "b", status: "live" }, { id: "c", status: "in_progress" }];
    const ok = ["docs/calc-evidence/a/scenarios.json", "docs/calc-evidence/a/screens/S1-page.png", "docs/calc-evidence/b/scenarios.json"];
    expect(evidenceRefreshIds(ok, rs)).toEqual(["a", "b"]);
    expect(evidenceRefreshIds([...ok, "src/calculators/a/index.ts"], rs)).toBeNull();
    expect(evidenceRefreshIds([...ok, "docs/calc-evidence/a/scenario-pages.json"], rs)).toBeNull();
    expect(evidenceRefreshIds([...ok, "docs/calc-evidence/a/spec.md"], rs)).toBeNull();
    expect(evidenceRefreshIds([...ok, "docs/roadmap/progress/a.json"], rs)).toBeNull();
    expect(evidenceRefreshIds([...ok, "docs/calc-evidence/c/scenarios.json"], rs)).toBeNull();
    expect(evidenceRefreshIds([], rs)).toBeNull();
  });
  it("blocks skipped ideas and unknown ids", () => {
    expect(checkSkipAhead(rows(), "d").join()).toMatch(/not a build row/);
    expect(checkSkipAhead(rows(), "zzz").join()).toMatch(/not in the tracker/);
  });
  it("lets the next three calculators in list order run together, not a fourth", () => {
    const build = (n, status = "not_started") => ({ id: `c${n}`, rank: n, kind: "build", status });
    const list = [build(1, "merged"), build(2), build(3), build(4), build(5)];
    for (const id of ["c2", "c3", "c4"]) expect(checkSkipAhead(list, id)).toEqual([]);
    expect(checkSkipAhead(list, "c5").join()).toMatch(/at most 3 run at once/);
    expect(checkSkipAhead(list, "c5", ["c2"])).toEqual([]);
  });
  it("the pilot goes first and alone", () => {
    const list = [{ id: "p", rank: 1, kind: "build", status: "in_progress" }, { id: "q", rank: 2, kind: "build", status: "not_started" }];
    expect(checkSkipAhead(list, "p", [], "p")).toEqual([]);
    expect(checkSkipAhead(list, "q", [], "p").join()).toMatch(/until the pilot "p" is merged/);
    expect(checkSkipAhead([{ ...list[0], status: "merged" }, list[1]], "q", [], "p")).toEqual([]);
  });
});

describe("tracker loading", () => {
  const files = { "docs/roadmap/tracker.json": JSON.stringify({ pilot: "a", calculators: [{ id: "a", rank: 1, kind: "build" }, { id: "b", rank: 2, kind: "build" }, { id: "s", rank: 3, kind: "skip", status: "skipped" }] }), "docs/roadmap/progress/a.json": JSON.stringify({ status: "in_progress", step: 4 }) };
  it("merges the plan with one progress file per calculator; no file means not_started", () => {
    const { calculators } = loadTracker((path) => files[path] ?? null);
    expect(calculators.map((r) => [r.id, r.status, r.step])).toEqual([["a", "in_progress", 4], ["b", "not_started", undefined], ["s", "skipped", undefined]]);
  });
  it("two calculators changing their own progress file never touch the same file", () => {
    const base = loadTracker((path) => files[path] ?? null).calculators;
    const head = loadTracker((path) => (path.endsWith("b.json") ? JSON.stringify({ status: "in_progress", step: 1 }) : files[path] ?? null)).calculators;
    expect(checkTrackerChange(base, head, ["b"])).toEqual([]);
  });
});

describe("gate guard", () => {
  it("flags the gate script, workflows and the site checklist", () => {
    expect(guardViolations(["src/x.ts", "scripts/loop-gate.mjs", ".github/workflows/deploy.yml", "docs/roadmap/SITE-CHECKLIST.md", "scripts/loop-gate-checks.mjs", "scripts/loop-red-run.mjs", "docs/roadmap/blocked.json", "docs/roadmap/LOOP.md"]).length).toBe(7);
    expect(guardViolations(["docs/roadmap/tracker.json"]).length).toBe(1);
    expect(guardViolations(["docs/roadmap/progress/cagr.json", "scripts/mobile-audit.mjs"])).toEqual([]);
  });
});

describe("ready for review", () => {
  it("lets a finished calculator (merged or live) leave draft, since a refresh or fix on a live calculator is maintenance", () => {
    expect(checkReadyForReview("ppf", "merged", false)).toEqual([]);
    expect(checkReadyForReview("ppf", "live", false)).toEqual([]);
  });
  it("still blocks an unfinished calculator from leaving draft, and never blocks a draft", () => {
    expect(checkReadyForReview("ppf", "in_progress", false)).toHaveLength(1);
    expect(checkReadyForReview("ppf", "in_progress", true)).toEqual([]);
  });
});
