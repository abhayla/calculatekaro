import { describe, expect, it } from "vitest";
import {
  checkCommitOrder, checkComparison, checkFinalReview, checkPrBoxes, checkRedRun, checkResearch, checkReview,
  checkScenarios, checkSiteChecklist, checkSkipAhead, checkSpec, checkTestSource, checkTrackerChange,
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
  });
  it("red run must have failed and name only tests that still exist", () => {
    expect(checkRedRun("RED-EXIT: 1\n- a\n- b\n", ["a", "b", "c"])).toEqual([]);
    expect(checkRedRun("RED-EXIT: 0\n- a\n", ["a"]).join()).toMatch(/non-zero/);
    expect(checkRedRun("RED-EXIT: 1\n- gone\n", ["a"]).join()).toMatch(/gone or renamed/);
    expect(checkRedRun("RED-EXIT: 1\n", ["a"]).join()).toMatch(/no test names/);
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
  it("allows marking another row blocked without building it", () => {
    expect(checkTrackerChange(rows(), with_("c", { status: "blocked" }), ["b"])).toEqual([]);
  });
  it("blocks skipping ahead and skipped ideas", () => {
    expect(checkSkipAhead(rows(), "b")).toEqual([]);
    expect(checkSkipAhead(rows(), "c").join()).toMatch(/while "b"/);
    expect(checkSkipAhead(rows(), "d").join()).toMatch(/not a build row/);
    expect(checkSkipAhead(rows(), "zzz").join()).toMatch(/not in the tracker/);
    expect(checkSkipAhead(with_("b", { status: "blocked" }), "c")).toEqual([]);
  });
});

describe("gate guard", () => {
  it("flags the gate script, workflows and the site checklist", () => {
    expect(guardViolations(["src/x.ts", "scripts/loop-gate.mjs", ".github/workflows/deploy.yml", "docs/roadmap/SITE-CHECKLIST.md", "scripts/loop-gate-checks.mjs"]).length).toBe(4);
    expect(guardViolations(["docs/roadmap/tracker.json", "scripts/mobile-audit.mjs"])).toEqual([]);
  });
});
