// Share-preview images: one 1200x630 PNG per page, drawn from that page's own data
// (src/lib/share-card.ts: title, and the calculator's default answer when it has one),
// so a new calculator folder gets its image with no hand work.
//   npm run og                      writes public/og/<slug>.png and src/lib/share-cards.json
//   node scripts/og-images.mjs --out <dir> [--only stem,stem]   (samples; does not touch cards.json)
// The PNGs are committed so the build needs no browser; src/lib/share-card.test.ts fails
// when a page has no image or cards.json is out of date.
import { mkdir, writeFile, rm } from "node:fs/promises";
import { fileURLToPath, pathToFileURL } from "node:url";
import { dirname, join } from "node:path";
import { tmpdir } from "node:os";
import { createRequire } from "node:module";
import { chromium } from "playwright";
import { createServer } from "vite";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const require = createRequire(import.meta.url);
const FONT_DIR = join(dirname(require.resolve("@fontsource/inter/package.json")), "files");
const font = (weight) => pathToFileURL(join(FONT_DIR, `inter-latin-${weight}-normal.woff2`)).href;

const WIDTH = 1200;
const HEIGHT = 630;
const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

/** Answer type steps down as the answer gets longer ("₹56 lakh" 8 chars, "₹1.23 crore" 11). */
const answerSize = (answer) => (answer.length <= 10 ? 180 : answer.length <= 13 ? 150 : 120);
const titleSize = (title) => (title.length <= 30 ? 104 : 92);

function cardHtml(card) {
  const body = card.answer
    ? `<div class="t">${esc(card.title)}</div><div class="q">${esc(card.question)}</div>
<div class="big" style="font-size:${answerSize(card.answer)}px">${esc(card.answer)}</div>${card.note ? `<div class="cap">${esc(card.note)}</div>` : ""}`
    : `<div class="big" style="font-size:${titleSize(card.title)}px;margin-top:40px">${esc(card.title)}</div><div class="sub">${esc(card.subtitle)}</div>`;
  return `<!doctype html><html><head><meta charset="utf-8"><style>
@font-face{font-family:Inter;font-weight:400;src:url(${font(400)})}
@font-face{font-family:Inter;font-weight:700;src:url(${font(700)})}
@font-face{font-family:Inter;font-weight:800;src:url(${font(800)})}
*{box-sizing:border-box;margin:0}
body{width:${WIDTH}px;height:${HEIGHT}px;font-family:Inter,sans-serif;overflow:hidden;background:#1e56d8;color:#fff;padding:60px 80px;display:flex;flex-direction:column;border-top:18px solid #fff}
.lg{font-size:38px;font-weight:800;letter-spacing:-.5px}.lg span{color:#a9c8ff}
.t{font-size:38px;font-weight:700;color:#cfe0ff;margin-top:24px}
.q{font-size:36px;font-weight:700;margin-top:34px}
.big{font-weight:800;letter-spacing:-6px;line-height:1.02;margin-top:6px}
.cap{font-size:32px;font-weight:700;color:#cfe0ff;margin-top:14px}
.sub{font-size:30px;font-weight:700;color:#cfe0ff;margin-top:26px;line-height:1.3;max-width:1000px}
.foot{margin-top:auto;padding-top:18px;display:flex;justify-content:space-between;font-size:26px;font-weight:700;color:#cfe0ff;white-space:nowrap}
</style></head><body>
<div class="lg">Calculate<span>Karo</span></div>${body}
<div class="foot"><span>${esc(card.address)}</span><span>Free · India</span></div>
</body></html>`;
}

async function main() {
  const args = process.argv.slice(2);
  const arg = (name) => (args.includes(name) ? args[args.indexOf(name) + 1] : undefined);
  const outArg = arg("--out");
  const outDir = outArg ?? join(ROOT, "public/og");
  const only = arg("--only")?.split(",");

  const vite = await createServer({ server: { middlewareMode: true }, appType: "custom", logLevel: "silent" });
  let cards;
  try {
    cards = (await vite.ssrLoadModule("/src/lib/share-card.ts")).allShareCards();
  } finally {
    await vite.close();
  }
  const picked = cards.filter((c) => !only || only.includes(c.stem));

  await mkdir(outDir, { recursive: true });
  const work = join(tmpdir(), `og-cards-${process.pid}`);
  await mkdir(work, { recursive: true });
  const browser = await chromium.launch(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {});
  try {
    const page = await browser.newPage({ viewport: { width: WIDTH, height: HEIGHT }, deviceScaleFactor: 1 });
    for (const card of picked) {
      const file = join(work, `${card.stem}.html`);
      await writeFile(file, cardHtml(card));
      await page.goto(pathToFileURL(file).href);
      await page.evaluate(() => document.fonts.ready);
      const overflow = await page.evaluate((h) => document.body.scrollHeight > h || document.body.scrollWidth > 1200, HEIGHT);
      if (overflow) throw new Error(`[og] card "${card.stem}" overflows ${WIDTH}x${HEIGHT}: shorten its title or answer`);
      await page.screenshot({ path: join(outDir, `${card.stem}.png`) });
    }
  } finally {
    await browser.close();
    await rm(work, { recursive: true, force: true });
  }
  if (!outArg && !only) await writeFile(join(ROOT, "src/lib/share-cards.json"), JSON.stringify(Object.fromEntries(cards.map((c) => [c.stem, c])), null, 2) + "\n");
  console.log(`[og] wrote ${picked.length} image(s) to ${outDir}`);
}

await main();
