// Mobile overflow/tap-target audit. Usage: NODE_PATH=$(npm root -g) node scripts/mobile-audit.cjs http://127.0.0.1:5173 /tmp/out tag
// Needs Playwright (preinstalled in cloud sessions) and a running dev/preview server. Fails nothing; prints a JSON report.
const { chromium } = require("playwright");
const fs = require("fs");
const [,, base, outDir, tag] = process.argv; (async()=>{
fs.mkdirSync(outDir, { recursive: true });
const b = await chromium.launch();
const results = {};
for (const w of [360, 390]) {
  const ctx = await b.newContext({ viewport: { width: w, height: 800 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  const p = await ctx.newPage();
  const pages = [
    ["home", "/"],
    ["workspace", "/compare-investments/"],["car", "/car-cost-calculator/"],["salary", "/salary-tax-optimizer/"],["cashloan", "/cash-vs-loan/"],
  ];
  for (const [name, path] of pages) {
    await p.goto(base + path, { waitUntil: "networkidle" });
    if (name === "workspace") {
      // add apartment
      const btn = p.getByRole("button", { name: /apartment/i }).first();
      if (await btn.count()) await btn.click();
      await p.waitForTimeout(500);
    }
    const over = await p.evaluate((vw) => {
      const out = [];
      const sw = document.documentElement.scrollWidth;
      for (const el of document.querySelectorAll("body *")) {
        const r = el.getBoundingClientRect();
        if (r.width > 0 && (r.right > vw + 1 || r.left < -1)) {
          // skip if inside a scroll container
          let a = el.parentElement, scrolled = false;
          while (a && a !== document.body) { const o = getComputedStyle(a).overflowX; if (o === "auto" || o === "scroll") { scrolled = true; break; } a = a.parentElement; }
          if (!scrolled) out.push(`${el.tagName.toLowerCase()}.${(el.className||"").toString().split(" ").join(".")} right=${Math.round(r.right)}`);
        }
      }
      const small = [...document.querySelectorAll("button,a,input,select,summary")].filter(e => { const r = e.getBoundingClientRect(); return r.width>0 && (r.height < 40) && !(e.type==="checkbox"); }).map(e => `${e.tagName.toLowerCase()}.${(e.className||"").toString().split(" ")[0]} ${Math.round(e.getBoundingClientRect().width)}x${Math.round(e.getBoundingClientRect().height)}`);
      const tiny = [...document.querySelectorAll("body *")].filter(e => e.childNodes.length && [...e.childNodes].some(n=>n.nodeType===3&&n.textContent.trim()) && parseFloat(getComputedStyle(e).fontSize) < 12).map(e=>`${e.tagName.toLowerCase()}.${(e.className||"").toString().split(" ")[0]} ${getComputedStyle(e).fontSize}`);
      return { scrollWidth: sw, vw, overflow: [...new Set(out)].slice(0, 25), small: [...new Set(small)].slice(0, 25), tiny: [...new Set(tiny)].slice(0, 15) };
    }, w);
    results[`${name}@${w}`] = over;
    await p.screenshot({ path: `${outDir}/${tag}-${name}-${w}.png`, fullPage: true });
  }
  await ctx.close();
}
fs.writeFileSync(`${outDir}/${tag}-report.json`, JSON.stringify(results, null, 2));
console.log(JSON.stringify(results, null, 2));
await b.close();
})();
