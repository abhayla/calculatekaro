// Pure checks behind scripts/loop-gate.mjs (the calculator build loop gate, docs/roadmap/LOOP.md).
// No git, no file system: every function takes text and returns a list of problems (empty = ok),
// so each rule is unit-tested in scripts/loop-gate-checks.test.mjs.
import { createHash } from "node:crypto";

export const MAX_STEP = 11;
export const SITE_CHECKLIST_ROWS = 13;
export const USABILITY_ITEMS = 9;
export const SCENARIO_PLACES = ["compute", "page", "compare"];

/** Evidence files in the order of the loop, and the step that produces each. */
export const EVIDENCE = [
  { file: "research.md", step: 1 },
  { file: "spec.md", step: 3 },
  { file: "spec-review.md", step: 3 },
  { file: "red-run.txt", step: 4 },
  { file: "scenarios.json", step: 7 },
  { file: "comparison.md", step: 8 },
  { file: "site-checklist.md", step: 9 },
  { file: "usability.md", step: 10 },
  { file: "review.md", step: 11 },
];
export const TEST_STEP = 4;
export const CODE_STEP = 5;
export const CODE_FILES = ["index.ts", "README.md", "seo.json"];

export const sha256 = (text) => createHash("sha256").update(text).digest("hex");

const missingHeadings = (text, headings) =>
  headings.filter((h) => !new RegExp(`^##\\s+${h}\\s*$`, "mi").test(text)).map((h) => `missing heading "## ${h}"`);

const keyLine = (text, key) => {
  const m = text.match(new RegExp(`^${key}:\\s*(.+?)\\s*$`, "mi"));
  return m ? m[1] : null;
};

export function checkResearch(text) {
  const problems = missingHeadings(text, ["Sources", "Fields", "Sample inputs and outputs", "Rules and rates", "Search titles", "Differences"]);
  const hosts = new Set([...text.matchAll(/https:\/\/([a-z0-9.-]+)/gi)].map((m) => m[1].replace(/^www\./, "").toLowerCase()));
  if (hosts.size < 3) problems.push(`research.md names ${hosts.size} different https sites, need at least 3`);
  const dates = new Set(text.match(/\b20\d\d-\d\d-\d\d\b/g) ?? []);
  if (dates.size < 1) problems.push("research.md has no YYYY-MM-DD date for when the sources were opened");
  return problems;
}

export function scenarioIds(specText) {
  return [...specText.matchAll(/^-\s+(S\d+)\b/gm)].map((m) => m[1]);
}

export function checkSpec(text) {
  const problems = missingHeadings(text, ["Fields", "Formula", "Cashflows and timeline", "Year by month table", "Out of scope", "Scenarios"]);
  if (scenarioIds(text).length < 5) problems.push("spec.md lists fewer than 5 scenarios (lines starting '- S1', '- S2', ...)");
  return problems;
}

export function checkReview(text, { specText, label }) {
  const problems = [];
  if (keyLine(text, "reviewer") !== "fresh") problems.push(`${label} must contain the line "reviewer: fresh"`);
  if (keyLine(text, "open-findings") !== "0") problems.push(`${label} must contain "open-findings: 0" (no open High or Medium finding)`);
  if (!/^verdict:\s*PASS\s*$|^result:\s*PASS\s*$/im.test(text)) problems.push(`${label} must contain "verdict: PASS"`);
  if (specText !== undefined) {
    const want = keyLine(text, "spec-sha256");
    if (want !== sha256(specText)) problems.push(`${label} spec-sha256 does not match spec.md: the spec changed after its review, get a new review`);
  }
  return problems;
}

export function checkFinalReview(text) {
  const problems = checkReview(text, { label: "review.md" });
  if (!/^##\s+Side by side\s*$/im.test(text)) problems.push('review.md is missing "## Side by side"');
  const rows = text.split("\n").filter((l) => /^\|\s*https:\/\//.test(l));
  if (rows.length < 3) problems.push(`review.md side-by-side table has ${rows.length} competitor rows, need 3 (rows start with "| https://")`);
  return problems;
}

/** red-run.txt: written by `npm run loop:red -- <id>`; lists the test names and that the run failed before any code existed. */
export function redRunNames(text) {
  const lines = text.split("\n");
  const start = lines.findIndex((l) => l.startsWith("TESTS:"));
  if (start < 0) return [];
  const names = [];
  for (const l of lines.slice(start + 1)) {
    if (l.trim() === "") break;
    if (l.startsWith("- ")) names.push(l.slice(2).trim());
  }
  return names;
}

export function checkRedRun(text, finalTestNames, minNames = 5) {
  const problems = [];
  const exit = keyLine(text, "RED-EXIT");
  if (!exit || !/^\d+$/.test(exit) || Number(exit) === 0) problems.push('red-run.txt must contain "RED-EXIT: <non-zero code>"');
  const listed = redRunNames(text);
  if (listed.length < minNames) problems.push(`red-run.txt lists ${listed.length} test names, need at least ${minNames} (one per scenario, and at least 5)`);
  const final = new Set(finalTestNames);
  for (const name of listed) if (!final.has(name)) problems.push(`test "${name}" was in the red run but is gone or renamed in the final test file`);
  return problems;
}

export function testNames(testSource) {
  return [...testSource.matchAll(/\b(?:it|test)(?:\.each\([^)]*\))?\(\s*(["'`])((?:\\.|(?!\1).)*)\1/g)].map((m) => m[2]);
}

export function checkScenarioTests(specText, names) {
  return scenarioIds(specText)
    .filter((id) => !names.some((n) => new RegExp(`\\b${id}\\b`).test(n)))
    .map((id) => `no test name mentions scenario ${id} (name each test "S3 ...")`);
}

export function checkTestSource(text) {
  const problems = [];
  if (/\b(?:it|test|describe)\.(?:skip|only|todo|fails|failing)\b|\bxit\(|\bxdescribe\(|\bxtest\(/.test(text)) problems.push("test file uses skip, only, todo or fails: every test must run");
  const sources = (text.match(/\bsource:\s*["'`]/g) ?? []).length;
  if (sources < 5) problems.push(`test file has ${sources} "source:" tags, need at least 5 reference cases each with a source`);
  if (!/source:\s*["'`]hand-derived/.test(text)) problems.push('at least one case must have source: "hand-derived ..." (derived from the formula, not copied from a site)');
  if (testNames(text).length < 5) problems.push("test file has fewer than 5 tests");
  return problems;
}

export function checkScenarios(jsonText, { specText, codeTree }) {
  let data;
  try {
    data = JSON.parse(jsonText);
  } catch {
    return ["scenarios.json is not valid JSON"];
  }
  const problems = [];
  if (data.codeTree !== codeTree) problems.push(`scenarios.json ran on code tree ${data.codeTree}, the PR has ${codeTree}: re-run the scenarios on this code`);
  const results = Array.isArray(data.results) ? data.results : [];
  for (const id of scenarioIds(specText)) {
    for (const place of SCENARIO_PLACES) {
      const hit = results.find((r) => r.id === id && r.place === place);
      if (!hit) problems.push(`scenario ${id} has no result in ${place}`);
      else if (hit.result !== "pass") problems.push(`scenario ${id} failed in ${place}`);
      else if (!hit.asserted || String(hit.asserted).length < 5) problems.push(`scenario ${id} in ${place} does not say what was asserted`);
    }
  }
  for (const r of results) if (r.result !== "pass") problems.push(`result ${r.id}/${r.place} is ${r.result}`);
  return problems;
}

export function checkComparison(text) {
  const problems = missingHeadings(text, ["With FD", "With four others", "Share link"]);
  if (!/^result:\s*PASS\s*$/im.test(text)) problems.push('comparison.md must contain "result: PASS"');
  return problems;
}

export function checkSiteChecklist(text) {
  const problems = [];
  for (let n = 1; n <= SITE_CHECKLIST_ROWS; n++) {
    const row = text.split("\n").find((l) => new RegExp(`^\\|\\s*${n}\\s*\\|`).test(l));
    if (!row) problems.push(`site-checklist.md has no row ${n}`);
    else {
      const cells = row.split("|").map((c) => c.trim());
      if (cells[3] !== "PASS") problems.push(`site-checklist.md row ${n} is not PASS`);
      if ((cells[4] ?? "").length < 5) problems.push(`site-checklist.md row ${n} has no evidence`);
    }
  }
  return problems;
}

export function checkUsability(text) {
  const problems = [];
  for (let n = 1; n <= USABILITY_ITEMS; n++) {
    if (!new RegExp(`^- \\[x\\]\\s+U${n}\\b`, "m").test(text)) problems.push(`usability.md item U${n} is not ticked [x] (a failed user-friendly check blocks the calculator)`);
  }
  if (!/^result:\s*PASS\s*$/im.test(text)) problems.push('usability.md must contain "result: PASS"');
  return problems;
}

/** PR body boxes "- [x] 1. ..." up to the finished step. */
export function checkPrBoxes(body, upToStep) {
  const problems = [];
  for (let n = 1; n <= upToStep; n++) {
    if (!new RegExp(`^- \\[x\\]\\s+${n}\\.`, "mi").test(body)) problems.push(`PR checklist box ${n} is not ticked`);
  }
  return problems;
}

/**
 * Commit order. `commits` = [{ files: [...] }] oldest first. Needs
 * research <= spec <= spec-review < tests <= red-run < first code file.
 */
export function checkCommitOrder(commits, id) {
  const ev = (f) => `docs/calc-evidence/${id}/${f}`;
  const folder = `src/calculators/${id}/`;
  const testFile = `${folder}${id}.test.ts`;
  const first = (pred) => commits.findIndex((c) => c.files.some(pred));
  const at = {
    research: first((f) => f === ev("research.md")),
    spec: first((f) => f === ev("spec.md")),
    review: first((f) => f === ev("spec-review.md")),
    test: first((f) => f === testFile),
    red: first((f) => f === ev("red-run.txt")),
    code: first((f) => f.startsWith("src/") && f !== testFile && !/\.fixtures?\.|\.snap$/.test(f)),
  };
  const problems = [];
  const has = (k) => at[k] >= 0;
  const before = (a, b, strict) => !has(a) || !has(b) || (strict ? at[a] < at[b] : at[a] <= at[b]);
  if (has("code") && !has("test")) problems.push("code was committed but there is no test file commit");
  if (has("test") && !has("review")) problems.push("tests were committed but there is no spec-review.md commit");
  if (!before("research", "spec", false)) problems.push("spec.md was committed before research.md");
  if (!before("spec", "review", false)) problems.push("spec-review.md was committed before spec.md");
  if (!before("review", "test", true)) problems.push("the test file was committed in or before the spec review commit: spec review must come first");
  if (!before("test", "red", false)) problems.push("red-run.txt was committed before the test file");
  if (!before("red", "code", true)) problems.push("code was committed before (or together with) red-run.txt: tests and their failing run must come first");
  if (!before("test", "code", true)) problems.push("code was committed before (or together with) the tests");
  return problems;
}

/** Which tracker rows a PR may change, and how. Rows are compared as JSON. */
export function checkTrackerChange(baseRows, headRows, touchedIds) {
  const problems = [];
  const baseById = new Map(baseRows.map((r) => [r.id, r]));
  const headById = new Map(headRows.map((r) => [r.id, r]));
  for (const id of baseById.keys()) if (!headById.has(id)) problems.push(`tracker row "${id}" was deleted`);
  for (const [id, head] of headById) {
    const base = baseById.get(id);
    if (!base) {
      problems.push(`tracker row "${id}" is new; rows come from the approved plan`);
      continue;
    }
    if (JSON.stringify(base) === JSON.stringify(head)) continue;
    const goesLive = touchedIds.length === 0 && base.status === "merged" && head.status === "live" && /^\d{4}-\d\d-\d\d$/.test(head.liveOn ?? "") && JSON.stringify({ ...head, status: "merged", liveOn: undefined }) === JSON.stringify({ ...base, liveOn: undefined });
    if (goesLive) continue;
    if (head.status === "blocked" || base.status === "blocked") problems.push(`row "${id}": blocked is kept in docs/roadmap/blocked.json, which only Abhay changes`);
    if (!touchedIds.includes(id)) problems.push(`tracker row "${id}" changed but this PR does not build it`);
    if (touchedIds.includes(id)) {
      if (head.status === "in_progress" && base.status === "in_progress" && head.step < base.step) problems.push(`row "${id}": step went backwards (${base.step} to ${head.step})`);
      if (!["in_progress", "merged"].includes(head.status)) problems.push(`row "${id}": a PR may only set status in_progress or merged, not ${head.status}`);
      if (["merged", "live"].includes(base.status)) problems.push(`row "${id}" was already ${base.status} and cannot be reopened by a PR`);
      if (head.status === "in_progress" && !(Number.isInteger(head.step) && head.step >= 0 && head.step <= MAX_STEP)) problems.push(`row "${id}": in_progress needs step 0 to ${MAX_STEP}`);
      for (const key of ["id", "rank", "wave", "name", "kind", "requires", "exception"]) {
        if (JSON.stringify(base[key]) !== JSON.stringify(head[key])) problems.push(`row "${id}": field "${key}" may not be changed by a calculator PR`);
      }
    }
  }
  return problems;
}

export const MAX_PARALLEL = 3;

/**
 * Start rule. The pilot calculator goes first and alone. After that a calculator may start when at most
 * MAX_PARALLEL - 1 build rows with a lower rank are still unfinished, so the next three in list order can run together.
 */
/** A PR ready for review may only touch a calculator that is finished: "merged" while its PR is open, "live" once it is deployed (a refresh or fix on a live calculator is maintenance). Returns problem strings. */
export function checkReadyForReview(id, status, isDraft) {
  if (isDraft || ["merged", "live"].includes(status)) return [];
  return [`[${id}] this PR is ready for review but the tracker row is ${status}: only a finished calculator (merged or live) may leave draft`];
}

export function checkSkipAhead(baseRows, id, blockedIds = [], pilotId = null) {
  const row = baseRows.find((r) => r.id === id);
  if (!row) return [`"${id}" is not in the tracker; new calculators come from the approved plan`];
  if (row.kind !== "build") return [`"${id}" is not a build row (status ${row.status}); it was proposed to be skipped`];
  const unfinished = (r) => !["merged", "live"].includes(r.status) && !blockedIds.includes(r.id);
  const pilot = baseRows.find((r) => r.id === pilotId);
  if (pilot && id !== pilotId && unfinished(pilot)) return [`cannot start "${id}" until the pilot "${pilotId}" is merged (status ${pilot.status})`];
  const lowerUnfinished = baseRows.filter((r) => r.kind === "build" && r.rank < row.rank && unfinished(r));
  if (lowerUnfinished.length >= MAX_PARALLEL) {
    return [`cannot start "${id}": ${lowerUnfinished.length} calculators ranked before it are unfinished (${lowerUnfinished.map((r) => r.id).join(", ")}); at most ${MAX_PARALLEL} run at once, in list order`];
  }
  return [];
}

export const GATE_FILES = [
  /^scripts\/(loop|rules)-[a-z.-]+\.mjs$/,
  /^\.github\/workflows\//,
  /^\.github\/pull_request_template\.md$/,
  /^docs\/roadmap\/(SITE-CHECKLIST|LOOP|blocked|tracker)\.(md|json)$/,
];
export const guardViolations = (changedFiles) => changedFiles.filter((f) => GATE_FILES.some((re) => re.test(f)));

/** Calculator ids a PR changes, from its changed files. A progress file does not count when that row is `live`: marking a
 * merged calculator live is a tracker-only change (see checkTrackerChange), so it must not look like building it. */
export function touchedCalculatorIds(files, liveIds = new Set()) {
  const touched = new Set();
  for (const f of files) {
    const progress = f.match(/^docs\/roadmap\/progress\/([^/]+)\.json$/);
    if (progress && liveIds.has(progress[1])) continue;
    const m = f.match(/^src\/calculators\/([^/]+)\//) ?? f.match(/^docs\/calc-evidence\/([^/_][^/]*)\//) ?? progress;
    if (m && m[1] !== "core") touched.add(m[1]);
  }
  return touched;
}

const EVIDENCE_REFRESH_FILE = /^docs\/calc-evidence\/([^/_][^/]*)\/(?:scenarios\.json|screens\/[^/]+)$/;

/** A PR that only re-runs scenarios for calculators that are already merged or live (after shared code changed their
 * code tree). Returns the calculator ids, or null when the PR changes anything else, so mixed changes fall back to the
 * normal one-calculator-per-PR rule. Each id still has to pass the full calculator check (every scenario passes and the
 * code tree matches), and scenario-pages.json, the spec and the tracker are not in the allowed list. */
export function evidenceRefreshIds(files, rows) {
  if (files.length === 0) return null;
  const ids = new Set();
  for (const f of files) {
    const m = f.match(EVIDENCE_REFRESH_FILE);
    if (!m) return null;
    ids.add(m[1]);
  }
  for (const id of ids) {
    const row = rows.find((r) => r.id === id);
    if (!row || !["merged", "live"].includes(row.status)) return null;
  }
  return [...ids];
}
