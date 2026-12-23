// Answer check: opens every calculator in the Compare page at 390px with the fixed reference assumptions and default inputs,
// and requires the page to show the same "Total invested" and "Value at horizon" as the saved reference results
// (docs/calc-evidence/_golden/<id>.json). Catches a page that loads fine but shows a wrong or empty number.
// Local: npm run build && npm run check:answers      Live (after a deploy): BASE_URL=https://calculatekaro.in npm run check:answers
import { spawn } from "node:child_process";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { chromium } from "playwright";
import { createServer } from "vite";

const GOLDEN_DIR = "docs/calc-evidence/_golden";
const LIVE = Boolean(process.env.BASE_URL);
const PORT = 4191;
const BASE = LIVE ? process.env.BASE_URL.replace(/\/$/, "") : `http://127.0.0.1:${PORT}`;
const ASSUMPTIONS = { startDate: "2027-01-01", horizonYears: 10, inflationPct: 6, taxSlabPct: 30 };

const ids = readdirSync(GOLDEN_DIR).filter((f) => f.endsWith(".json")).map((f) => f.replace(/\.json$/, ""));
if (ids.length === 0) throw new Error(`[answer-check] ${GOLDEN_DIR} has no reference files`);

let preview = null;
if (!LIVE) {
  if (!existsSync("dist/index.html")) throw new Error("[answer-check] dist/ is missing: run `npm run build` first");
  preview = spawn("npx", ["vite", "preview", "--port", String(PORT), "--strictPort", "--host", "127.0.0.1"], { stdio: "ignore" });
  for (let i = 0; i < 60; i++) {
    try {
      if ((await fetch(BASE)).ok) break;
    } catch {
      /* not up yet */
    }
    await new Promise((r) => setTimeout(r, 500));
  }
}

const vite = await createServer({ server: { middlewareMode: true }, appType: "custom", logLevel: "silent" });
const workspace = await vite.ssrLoadModule("/src/calculators/core/workspace.ts");
const { getCalculator } = await vite.ssrLoadModule("/src/calculators/core/registry.ts");
const { inr } = await vite.ssrLoadModule("/src/lib/format.ts");
const failures = [];
const browser = await chromium.launch(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {});
try {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  await ctx.route((u) => !u.href.startsWith(BASE), (route) => route.abort());
  for (const id of ids) {
    // A standalone calculator (Salary) is never placed in Compare, so it has no Compare row to read.
    if (getCalculator(id)?.manifest.standalone) {
      console.log(`skip ${id} (standalone, not in Compare)`);
      continue;
    }
    const summary = JSON.parse(readFileSync(`${GOLDEN_DIR}/${id}.json`, "utf8")).defaults?.summary;
    if (!summary) {
      failures.push(`${id}: the saved reference has no default result`);
      continue;
    }
    const page = await ctx.newPage();
    const state = workspace.addInstance({ ...workspace.createWorkspace(new Date("2027-01-01T00:00:00Z")), assumptions: ASSUMPTIONS, instances: [] }, id);
    const hash = Buffer.from(JSON.stringify(state)).toString("base64url");
    await page.goto(`${BASE}/compare-investments/#w=${hash}`, { waitUntil: "networkidle" });
    const text = (await page.innerText("body")).replace(/\s+/g, " ");
    if (process.env.DEBUG_ANSWERS) console.log(id, text.slice(0, 1500));
    for (const [label, value] of [["Total invested", summary.totalInvested], ["Value at horizon", summary.finalValue]]) {
      if (!Number.isFinite(value) || Math.round(value) === 0) continue;
      const accepted = [0, -0.01, 0.01].map((d) => inr(Math.round(value + d)));
      if (!accepted.some((shown) => text.includes(shown))) failures.push(`${id}: ${label} should show ${accepted[0]} but the page does not`);
    }
    await page.close();
    console.log(`${failures.some((f) => f.startsWith(`${id}:`)) ? "FAIL" : "ok  "} ${id}`);
  }
} finally {
  await browser.close();
  await vite.close();
  preview?.kill();
}
if (failures.length) {
  console.error(`\nAnswer check failed on ${BASE}:\n- ${failures.join("\n- ")}`);
  process.exit(1);
}
console.log(`Answer check passed for ${ids.length} calculators on ${BASE}.`);
