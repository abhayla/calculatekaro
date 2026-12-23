// Runs every spec scenario (S1, S2, ...) of one calculator in the three places the loop requires and writes
// docs/calc-evidence/<id>/scenarios.json (format: docs/calc-evidence/_template/README.md).
//   compute : the unit tests whose names mention the scenario (vitest)
//   page    : the calculator's own page at 390px with the scenario's inputs, text checks, no console errors
//   compare : the same inputs in the Compare workspace next to an FD
// Usage: npm run build && npm run scenarios -- <id>      (needs docs/calc-evidence/<id>/scenario-pages.json)
import { execFileSync, spawn } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { chromium } from "playwright";
import { createServer } from "vite";
import { codeTreeHash } from "./loop-code-tree.mjs";
import { scenarioIds } from "./loop-gate-checks.mjs";

const id = process.argv[2];
if (!id) throw new Error("usage: npm run scenarios -- <calculator-id>");
const dir = `docs/calc-evidence/${id}`;
const PORT = 4189;
const BASE = `http://127.0.0.1:${PORT}`;
const FIXED_START = "2027-01-01";
const BAD_TEXT = /\bNaN\b|\bundefined\b|\bInfinity\b|\[object Object\]/;

const fail = (message) => {
  console.error(`Scenario runner: ${message}`);
  process.exit(1);
};

function requireCommitted() {
  const paths = [`src/calculators/${id}`, "src/calculators/core", "src/lib", "src/components", `${dir}/spec.md`, `${dir}/scenario-pages.json`];
  const dirty = execFileSync("git", ["status", "--porcelain", "--", ...paths], { encoding: "utf8" }).trim();
  if (dirty) fail(`commit these first (the result is tied to the committed code):\n${dirty}`);
}

function runCompute(ids) {
  const out = `/tmp/scenario-${id}.json`;
  try {
    execFileSync("npx", ["vitest", "run", `src/calculators/${id}`, "--reporter=json", `--outputFile=${out}`], { stdio: "ignore" });
  } catch {
    /* failures are read from the report below */
  }
  const report = JSON.parse(readFileSync(out, "utf8"));
  const tests = report.testResults.flatMap((f) => f.assertionResults);
  return ids.map((sid) => {
    const hits = tests.filter((t) => new RegExp(`\\b${sid}\\b`).test(t.fullName));
    const passed = hits.length > 0 && hits.every((t) => t.status === "passed");
    return { id: sid, place: "compute", result: passed ? "pass" : "fail", asserted: hits.length ? `${hits.length} test(s): ${hits.map((t) => t.title).join("; ")}`.slice(0, 400) : "no test found" };
  });
}

function runSharedChecks() {
  for (const [name, args] of [
    ["scenario matrix", ["vitest", "run", "src/calculators/core/scenario-matrix.test.ts"]],
    ["saved reference results", ["vitest", "run", "src/calculators/core/golden.test.ts"]],
  ]) {
    try {
      execFileSync("npx", args, { stdio: "ignore", env: { ...process.env, MATRIX_ID: id } });
    } catch {
      fail(`${name} failed for "${id}": run it directly to see why`);
    }
  }
}

async function startPreview() {
  if (!existsSync("dist/index.html")) fail("dist/ is missing: run `npm run build` first");
  const server = spawn("npx", ["vite", "preview", "--port", String(PORT), "--strictPort", "--host", "127.0.0.1"], { stdio: "ignore" });
  for (let i = 0; i < 60; i++) {
    try {
      if ((await fetch(BASE)).ok) return server;
    } catch {
      /* not up yet */
    }
    await new Promise((r) => setTimeout(r, 500));
  }
  server.kill();
  return fail("preview server did not start");
}

const hashFor = (state) => Buffer.from(JSON.stringify(state)).toString("base64url");
const squash = (text) => text.replace(/\s+/g, " ");

async function checkPage(browser, url, expects, shot) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  const page = await ctx.newPage();
  const errors = [];
  // Third-party hosts (analytics) are cut off so a run does not depend on them; only OUR files failing counts.
  await ctx.route((u) => !u.href.startsWith(BASE), (route) => route.abort());
  page.on("console", (m) => m.type() === "error" && !m.text().startsWith("Failed to load resource") && errors.push(m.text()));
  page.on("response", (r) => r.url().startsWith(BASE) && r.status() >= 400 && errors.push(`${r.status()} ${r.url()}`));
  page.on("pageerror", (e) => errors.push(String(e)));
  await page.goto(url, { waitUntil: "networkidle" });
  const text = squash(await page.innerText("body"));
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  mkdirSync(`${dir}/screens`, { recursive: true });
  await page.screenshot({ path: shot, fullPage: true });
  await ctx.close();
  const problems = [];
  if (errors.length) problems.push(`console errors: ${errors.slice(0, 2).join(" | ")}`);
  const bad = text.match(BAD_TEXT);
  if (bad) problems.push(`page shows "${bad[0]}"`);
  if (overflow > 1) problems.push(`page scrolls sideways by ${overflow}px at 390px`);
  for (const e of expects) if (!text.includes(squash(e))) problems.push(`expected text not found: "${e}"`);
  return problems;
}

async function main() {
  requireCommitted();
  const spec = readFileSync(`${dir}/spec.md`, "utf8");
  const ids = scenarioIds(spec);
  if (!existsSync(`${dir}/scenario-pages.json`)) fail(`${dir}/scenario-pages.json is missing (format: docs/calc-evidence/_template/README.md)`);
  const pages = JSON.parse(readFileSync(`${dir}/scenario-pages.json`, "utf8"));
  const missing = ids.filter((sid) => !pages[sid]);
  if (missing.length) fail(`scenario-pages.json has no entry for ${missing.join(", ")}`);

  runSharedChecks();
  const results = runCompute(ids);

  const vite = await createServer({ server: { middlewareMode: true }, appType: "custom", logLevel: "silent" });
  const ws = await vite.ssrLoadModule("/src/calculators/core/workspace.ts");
  await vite.ssrLoadModule("/src/calculators/core/registry.ts");
  const slug = JSON.parse(readFileSync(`src/calculators/${id}/seo.json`, "utf8")).slug;
  const stateFor = (inputs, withFd) => {
    const own = ws.createOwnPageWorkspace(id, new Date(`${FIXED_START}T00:00:00Z`));
    own.assumptions.startDate = FIXED_START;
    own.instances[0].inputs = { ...own.instances[0].inputs, ...inputs };
    return withFd ? ws.addInstance(own, "fd") : own;
  };

  const preview = await startPreview();
  const browser = await chromium.launch(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {});
  try {
    for (const sid of ids) {
      const { inputs = {}, expect: expects = [], expectCompare = [] } = pages[sid];
      const onPage = await checkPage(browser, `${BASE}/${slug}/#w=${hashFor(stateFor(inputs, false))}`, expects, `${dir}/screens/${sid}-page.png`);
      results.push({ id: sid, place: "page", result: onPage.length ? "fail" : "pass", asserted: onPage.length ? onPage.join("; ") : `own page at 390px: ${expects.length} text checks, no console errors, no NaN, no sideways scroll` });
      const inCompare = await checkPage(browser, `${BASE}/compare-investments/#w=${hashFor(stateFor(inputs, true))}`, expectCompare, `${dir}/screens/${sid}-compare.png`);
      results.push({ id: sid, place: "compare", result: inCompare.length ? "fail" : "pass", asserted: inCompare.length ? inCompare.join("; ") : `Compare with an FD at 390px: ${expectCompare.length} text checks, no console errors, no NaN, no sideways scroll` });
    }
  } finally {
    await browser.close();
    preview.kill();
    await vite.close();
  }

  writeFileSync(`${dir}/scenarios.json`, `${JSON.stringify({ codeTree: codeTreeHash(id), results }, null, 2)}\n`);
  const failed = results.filter((r) => r.result !== "pass");
  for (const r of failed) console.error(`FAIL ${r.id} ${r.place}: ${r.asserted}`);
  console.log(`${results.length - failed.length}/${results.length} scenario results pass. Wrote ${dir}/scenarios.json (commit it with the screens).`);
  process.exit(failed.length ? 1 : 0);
}

await main();
