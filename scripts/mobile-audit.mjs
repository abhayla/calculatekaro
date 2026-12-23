// Mobile gate at 360px and 390px. Fails (exit 1) if any page:
//   - scrolls sideways,
//   - has a visible form field under 16px text (iOS zooms the page) or a visible button/field under 44px tall,
//   - shows NaN / undefined / Infinity or throws a script error after extreme values (huge, zero, blank) are typed into every number field.
// Usage: npm run build && npm run test:mobile   (serves dist/ via `vite preview`)
// Live site: BASE_URL=https://calculatekaro.in npm run test:mobile   (no local server; pages come from the live sitemap)
import { chromium } from "playwright";
import { spawn } from "node:child_process";
import { readFileSync } from "node:fs";

const WIDTHS = [360, 390];
const PORT = 4179;
const LIVE = Boolean(process.env.BASE_URL);
const BASE = LIVE ? process.env.BASE_URL.replace(/\/$/, "") : `http://127.0.0.1:${PORT}`;
const SITEMAP = LIVE ? await (await fetch(`${BASE}/sitemap.xml`)).text() : readFileSync("dist/sitemap.xml", "utf8");
// Every page the build produced (sitemap.xml), so a new calculator page is audited with no change here.
const PAGES = [...SITEMAP.matchAll(/<loc>https?:\/\/[^/]+(\/[^<]*)<\/loc>/g)].map((m) => m[1]);
if (PAGES.length === 0) throw new Error("[mobile-audit] sitemap.xml lists no pages; run `npm run build` first");
const WORKSPACE = "/compare-investments/";

const server = LIVE ? null : spawn("npx", ["vite", "preview", "--port", String(PORT), "--strictPort", "--host", "127.0.0.1"], { stdio: "ignore" });
const stop = () => server?.kill();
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

/** Visible form fields under 16px text, and visible buttons/fields under 44px tall (runs in the page). */
function findTouchProblems() {
  const visible = (el) => {
    const r = el.getBoundingClientRect();
    const style = getComputedStyle(el);
    return r.width > 0 && r.height > 0 && style.visibility !== "hidden" && style.display !== "none";
  };
  const label = (el) => `${el.tagName.toLowerCase()}${el.className ? `.${String(el.className).split(" ")[0]}` : ""} "${(el.getAttribute("aria-label") || el.textContent || el.getAttribute("name") || "").trim().slice(0, 30)}"`;
  const out = [];
  for (const el of document.querySelectorAll("input:not([type=checkbox]):not([type=radio]):not([type=hidden]), select, textarea")) {
    if (!visible(el)) continue;
    const size = parseFloat(getComputedStyle(el).fontSize);
    if (size < 16) out.push(`font ${size}px: ${label(el)}`);
    if (el.getBoundingClientRect().height < 44) out.push(`height ${Math.round(el.getBoundingClientRect().height)}px: ${label(el)}`);
  }
  for (const el of document.querySelectorAll("button, [role=button]")) {
    if (!visible(el)) continue;
    const r = el.getBoundingClientRect();
    if (r.height < 44 || r.width < 44) out.push(`tap ${Math.round(r.width)}x${Math.round(r.height)}: ${label(el)}`);
  }
  return [...new Set(out)];
}

/** Types a value into every visible number field the way a user would (runs in the page); returns how many it changed. */
function typeIntoNumbers(value) {
  const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set;
  let changed = 0;
  for (const el of document.querySelectorAll("input[inputmode=decimal], input[type=number], input[inputmode=numeric]")) {
    const r = el.getBoundingClientRect();
    if (r.width === 0 || r.height === 0) continue;
    setter.call(el, value);
    el.dispatchEvent(new Event("input", { bubbles: true }));
    changed += 1;
  }
  return changed;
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
      const touch = await page.evaluate(findTouchProblems);
      if (touch.length) failures.push(`${path} @${width}: touch/font problems: ${touch.slice(0, 6).join("; ")}`);
      const errors = [];
      const onError = (e) => errors.push(String(e));
      page.on("pageerror", onError);
      for (const value of ["999999999999", "0", ""]) {
        await page.evaluate(typeIntoNumbers, value);
        const text = await page.innerText("body");
        const bad = text.match(/\bNaN\b|\bundefined\b|\bInfinity\b/);
        if (bad) failures.push(`${path} @${width}: page shows "${bad[0]}" after typing "${value || "(blank)"}" into the number fields`);
      }
      page.off("pageerror", onError);
      if (errors.length) failures.push(`${path} @${width}: script error after extreme values: ${errors[0]}`);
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
