// Calculator build loop gate (docs/roadmap/LOOP.md section 5).
//   node scripts/loop-gate.mjs            check this PR against its base (default origin/main)
//   node scripts/loop-gate.mjs --guard    fail if the PR changes the gate itself
//   node scripts/loop-gate.mjs --all      check every merged/live calculator on the current tree (deploy)
//   node scripts/loop-gate.mjs --status   print the next calculator and its first missing step
// CI runs this file from the base branch (not from the PR), so a PR cannot weaken it.
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import {
  CODE_FILES, CODE_STEP, EVIDENCE, MAX_STEP, TEST_STEP,
  checkCommitOrder, checkComparison, checkFinalReview, checkPrBoxes, checkRedRun, checkResearch,
  checkReview, checkScenarios, checkSiteChecklist, checkSkipAhead, checkSpec, checkTestSource,
  checkTrackerChange, checkUsability, guardViolations, testNames,
} from "./loop-gate-checks.mjs";

/** Named, reviewed exceptions: id -> the one check that is skipped. SWP was built before the loop existed. */
const EXCEPTIONS = { swp: "commit-order" };
const TRACKER = "docs/roadmap/tracker.json";
const BASE = process.env.LOOP_BASE || "origin/main";

const git = (...args) => execFileSync("git", args, { encoding: "utf8", maxBuffer: 64 * 1024 * 1024 });
const gitOrNull = (...args) => {
  try {
    return execFileSync("git", args, { encoding: "utf8", maxBuffer: 64 * 1024 * 1024, stdio: ["ignore", "pipe", "ignore"] });
  } catch {
    return null;
  }
};
const read = (path) => (existsSync(path) ? readFileSync(path, "utf8") : null);
const readJson = (path) => JSON.parse(read(path) ?? "null");

function changedFiles() {
  const mergeBase = git("merge-base", BASE, "HEAD").trim();
  return git("diff", "--name-only", `${mergeBase}...HEAD`).split("\n").filter(Boolean);
}

function loopRows(rows) {
  return rows.filter((r) => r.kind === "build");
}

/** Evidence and code checks for one calculator up to `step` (11 = finished). Returns problem strings. */
function checkCalculator(id, step, { prBody, skipOrderCheck }) {
  const problems = [];
  const ev = (f) => `docs/calc-evidence/${id}/${f}`;
  const folder = `src/calculators/${id}`;
  const testFile = `${folder}/${id}.test.ts`;
  const fail = (list) => problems.push(...list.map((p) => `[${id}] ${p}`));

  for (const { file, step: needAt } of EVIDENCE) {
    const present = existsSync(ev(file));
    if (step >= needAt && !present) problems.push(`[${id}] step ${needAt}: ${ev(file)} is missing`);
    if (step < needAt && present && !skipOrderCheck) problems.push(`[${id}] ${ev(file)} exists but the tracker says only step ${step} is finished`);
  }
  const hasTests = existsSync(testFile);
  if (step >= TEST_STEP && !hasTests) problems.push(`[${id}] step ${TEST_STEP}: ${testFile} is missing`);
  if (step < TEST_STEP && hasTests && !skipOrderCheck) problems.push(`[${id}] ${testFile} exists but the tracker says only step ${step} is finished`);
  for (const f of CODE_FILES) {
    const present = existsSync(`${folder}/${f}`);
    if (step >= CODE_STEP && !present) problems.push(`[${id}] step ${CODE_STEP}: ${folder}/${f} is missing`);
    if (step < CODE_STEP && present && !skipOrderCheck) problems.push(`[${id}] ${folder}/${f} exists but the tracker says only step ${step} is finished`);
  }

  const research = read(ev("research.md"));
  if (research) fail(checkResearch(research));
  const spec = read(ev("spec.md"));
  if (spec) fail(checkSpec(spec));
  const specReview = read(ev("spec-review.md"));
  if (specReview && spec !== null) fail(checkReview(specReview, { specText: spec, label: "spec-review.md" }));
  const testSource = read(testFile);
  if (testSource) {
    fail(checkTestSource(testSource));
    const red = read(ev("red-run.txt"));
    if (red) fail(checkRedRun(red, testNames(testSource)));
  }
  const scenarios = read(ev("scenarios.json"));
  if (scenarios && spec !== null) {
    const codeTree = gitOrNull("rev-parse", `HEAD:${folder}`)?.trim() ?? "none";
    fail(checkScenarios(scenarios, { specText: spec, codeTree }));
  }
  const comparison = read(ev("comparison.md"));
  if (comparison) fail(checkComparison(comparison));
  const siteChecklist = read(ev("site-checklist.md"));
  if (siteChecklist) fail(checkSiteChecklist(siteChecklist));
  const usability = read(ev("usability.md"));
  if (usability) fail(checkUsability(usability));
  const review = read(ev("review.md"));
  if (review) fail(checkFinalReview(review));

  if (prBody !== undefined && step > 0) fail(checkPrBoxes(prBody, Math.min(step, MAX_STEP)));

  if (!skipOrderCheck) {
    const log = git("log", "--reverse", "--name-only", "--format=@@%H", `${BASE}..HEAD`);
    const commits = log.split("@@").filter(Boolean).map((chunk) => ({ files: chunk.split("\n").slice(1).filter(Boolean) }));
    fail(checkCommitOrder(commits, id));
  }
  return problems;
}

function runPr() {
  const files = changedFiles();
  const baseTracker = JSON.parse(git("show", `${BASE}:${TRACKER}`));
  const headTracker = readJson(TRACKER);
  const rows = baseTracker.calculators;
  const problems = [];

  const touched = new Set();
  for (const f of files) {
    const m = f.match(/^src\/calculators\/([^/]+)\//) ?? f.match(/^docs\/calc-evidence\/([^/_][^/]*)\//);
    if (m && m[1] !== "core") touched.add(m[1]);
  }
  const knownBuild = new Set(loopRows(rows).map((r) => r.id));
  const existingFolders = new Set(git("ls-tree", "-d", "--name-only", `${BASE}:src/calculators/`).split("\n").filter(Boolean));
  const touchedLoop = [...touched].filter((id) => knownBuild.has(id) || !existingFolders.has(id));

  if (touchedLoop.length > 1) problems.push(`this PR touches ${touchedLoop.length} loop calculators (${touchedLoop.join(", ")}); one calculator per PR`);
  problems.push(...checkTrackerChange(rows, headTracker.calculators, touchedLoop));

  for (const id of touchedLoop) {
    problems.push(...checkSkipAhead(rows, id).map((p) => `[${id}] ${p}`));
    const baseRow = rows.find((r) => r.id === id);
    for (const required of baseRow?.requires ?? []) {
      if (gitOrNull("cat-file", "-e", `${BASE}:${required}`) === null) problems.push(`[${id}] cannot start: ${required} is not on main yet`);
    }
    const headRow = headTracker.calculators.find((r) => r.id === id);
    if (!headRow) continue;
    const step = headRow.status === "merged" ? MAX_STEP : headRow.step ?? 0;
    problems.push(...checkCalculator(id, step, { prBody: process.env.PR_BODY, skipOrderCheck: EXCEPTIONS[id] === "commit-order" }));
  }
  if (touchedLoop.length === 0) console.log("No loop calculator touched by this PR.");
  return problems;
}

function runAll() {
  const tracker = readJson(TRACKER);
  const problems = [];
  for (const row of loopRows(tracker.calculators)) {
    if (["merged", "live"].includes(row.status)) {
      problems.push(...checkCalculator(row.id, MAX_STEP, { prBody: undefined, skipOrderCheck: true }));
    }
  }
  return problems;
}

function runGuard() {
  return guardViolations(changedFiles()).map(
    (f) => `${f} is part of the gate. A PR cannot change it; Abhay merges gate changes himself as repository admin (docs/roadmap/LOOP.md section 5).`,
  );
}

function runStatus() {
  const tracker = readJson(TRACKER);
  const next = loopRows(tracker.calculators).find((r) => !["merged", "live"].includes(r.status));
  if (!next) return console.log("Every calculator in the tracker is merged or live.");
  const step = next.status === "in_progress" ? next.step ?? 0 : 0;
  console.log(`Next: ${next.name} (${next.id}), rank ${next.rank}, status ${next.status}, last finished step ${step}.`);
  for (const r of next.requires ?? []) console.log(`  needs ${r}: ${existsSync(r) ? "present" : "MISSING"}`);
  const missing = checkCalculator(next.id, step, { prBody: undefined, skipOrderCheck: true });
  console.log(missing.length ? `Problems at step ${step}:\n  ${missing.join("\n  ")}` : `Evidence up to step ${step} is in order. Do step ${step + 1} next (docs/roadmap/LOOP.md section 4).`);
}

const mode = process.argv[2];
if (mode === "--status") {
  runStatus();
} else {
  const problems = mode === "--guard" ? runGuard() : mode === "--all" ? runAll() : runPr();
  if (problems.length > 0) {
    console.error(`Loop gate failed (${problems.length}):\n- ${problems.join("\n- ")}`);
    process.exit(1);
  }
  console.log("Loop gate passed.");
}
