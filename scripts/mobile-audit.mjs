// Mobile gate: fails (exit 1) if any page scrolls horizontally at 360px or 390px.
// Usage: npm run build && npm run test:mobile   (serves dist/ via `vite preview`)
import { chromium } from "playwright";
import { spawn } from "node:child_process";
import { readFileSync } from "node:fs";

const WIDTHS = [360, 390];
const PORT = 4179;
const BASE = `http://127.0.0.1:${PORT}`;
// Every page the build produced (dist/sitemap.xml), so a new calculator page is audited with no change here.
const PAGES = [...readFileSync("dist/sitemap.xml", "utf8").matchAll(/<loc>https?:\/\/[^/]+(\/[^<]*)<\/loc>/g)].map((m) => m[1]);
if (PAGES.length === 0) throw new Error("[mobile-audit] dist/sitemap.xml lists no pages; run `npm run build` first");
const WORKSPACE = "/compare-investments/";

const server = spawn("npx", ["vite", "preview", "--port", String(PORT), "--strictPort", "--host", "127.0.0.1"], { stdio: "ignore" });
const stop = () => server.kill();
process.on("exit", stop);

async function waitForServer() {
  for (let i = 0; i < 60; i++) {
    try {
      if ((await fetch(BASE)).ok) return;
    } catch {
      /* not up yet */
    }
    await new Promise((r) => setTimeout(r, 500));
  }
  throw new Error(`[mobile-audit] preview server did not start on ${BASE}`);
}

/** Elements poking past the viewport and not inside a horizontal scroller (helps locate the culprit). */
function findOverflowers(vw) {
  const out = [];
  for (const el of document.querySelectorAll("body *")) {
    const r = el.getBoundingClientRect();
    if (r.width === 0 || r.right <= vw + 1) continue;
    let a = el.parentElement;
    let scrolled = false;
    while (a && a !== document.body) {
      const o = getComputedStyle(a).overflowX;
      if (o === "auto" || o === "scroll") { scrolled = true; break; }
      a = a.parentElement;
    }
    if (!scrolled) out.push(`${el.tagName.toLowerCase()}.${String(el.className).split(" ")[0]} right=${Math.round(r.right)}`);
  }
  return [...new Set(out)].slice(0, 8);
}

const failures = [];
try {
  await waitForServer();
  const browser = await chromium.launch(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {});
  for (const width of WIDTHS) {
    const ctx = await browser.newContext({ viewport: { width, height: 800 }, isMobile: true, hasTouch: true });
    const page = await ctx.newPage();
    for (const path of PAGES) {
      await page.goto(BASE + path, { waitUntil: "networkidle" });
      if (path === WORKSPACE) {
        // Add every registered calculator so each generated form and result view is exercised.
        const adders = page.locator(".ws-picker button");
        for (let i = 0; i < (await adders.count()); i++) {
          if (await adders.nth(i).isEnabled()) await adders.nth(i).dispatchEvent("click");
        }
      }
      const scrollWidth = await page.evaluate(() => document.documentElement.scrollWidth);
      const status = scrollWidth > width ? "FAIL" : "ok";
      console.log(`${status}  ${width}px  ${path}  scrollWidth=${scrollWidth}`);
      if (scrollWidth > width) {
        const culprits = await page.evaluate(findOverflowers, width);
        failures.push(`${path} @${width}: scrollWidth ${scrollWidth}; ${culprits.join(", ")}`);
      }
    }
    await ctx.close();
  }
  await browser.close();
} finally {
  stop();
}
if (failures.length > 0) {
  console.error(`\nMobile audit failed:\n${failures.join("\n")}`);
  process.exit(1);
}
