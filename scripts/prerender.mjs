// Build-time prerender — NO headless browser.
//
// After `vite build` emits dist/index.html (the SPA shell), this script clones
// that shell once per route defined in src/lib/seo-routes.json plus each
// src/calculators/<id>/seo.json (together the SSOT) and
// writes a static, crawler-ready page for each:
//   • per-route <title>, meta description, canonical, OG/Twitter tags
//   • per-route schema.org JSON-LD (WebApplication/WebSite + BreadcrumbList + FAQ)
//   • a static <h1> + intro + key content injected INSIDE #root, so no-JS
//     crawlers get real per-page HTML. React's createRoot().render() replaces
//     #root on mount, so there is no duplicate content for JS users.
// It also (re)generates dist/sitemap.xml from the same route list.
//
// Home (slug "") is written back to dist/index.html; every other route is
// written to dist/<slug>/index.html, which nginx's `try_files $uri $uri/
// /index.html` serves directly for that path.

import { readFile, writeFile, mkdir, readdir } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = join(__dirname, "..");
const DIST = join(ROOT, "dist");

const data = JSON.parse(
  await readFile(join(ROOT, "src/lib/seo-routes.json"), "utf8"),
);
const BASE = data.base;
const DEFAULT_OG = data.defaultOgImage;
// Calculator folders may carry their own page record (seo.json); folder name = view id.
const CALC_DIR = join(ROOT, "src/calculators");
const calculatorRoutes = [];
for (const id of (await readdir(CALC_DIR)).sort()) {
  try {
    calculatorRoutes.push({ ...JSON.parse(await readFile(join(CALC_DIR, id, "seo.json"), "utf8")), view: id });
  } catch (err) {
    if (err.code !== "ENOENT" && err.code !== "ENOTDIR") throw err;
  }
}
// Ready-made comparisons (src/comparisons/<id>.json) carry the same page fields; view id = "comparison-<id>" (see src/lib/ready-made-comparisons.ts).
const COMPARISON_DIR = join(ROOT, "src/comparisons");
const comparisonRoutes = [];
for (const file of (await readdir(COMPARISON_DIR)).filter((f) => f.endsWith(".json")).sort()) {
  const page = JSON.parse(await readFile(join(COMPARISON_DIR, file), "utf8"));
  comparisonRoutes.push({ ...page, view: `comparison-${file.replace(/\.json$/, "")}` });
}
const routes = [...data.routes, ...calculatorRoutes, ...comparisonRoutes];
for (const key of ["slug", "view"]) {
  const seen = new Set();
  for (const r of routes) {
    if (seen.has(r[key])) throw new Error(`[prerender] duplicate route ${key} "${r[key]}"`);
    seen.add(r[key]);
  }
}

const template = await readFile(join(DIST, "index.html"), "utf8");

function escapeHtml(s) {
  return String(s)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

const canonicalFor = (r) => (r.slug ? `${BASE}/${r.slug}/` : `${BASE}/`);
const ogImageFor = (r) => `${BASE}/og/${r.slug || "home"}.png`;

// Remove the SEO tags we regenerate; leave charset/viewport/robots/author/
// theme-color/favicon and the analytics <script> blocks untouched.
function stripSeo(html) {
  return html
    .replace(/<title>[\s\S]*?<\/title>\s*/gi, "")
    .replace(/<meta\s+name="description"[\s\S]*?>\s*/gi, "")
    .replace(/<meta\s+name="keywords"[\s\S]*?>\s*/gi, "")
    .replace(/<link\s+rel="canonical"[\s\S]*?>\s*/gi, "")
    .replace(/<meta\s+property="og:[\s\S]*?>\s*/gi, "")
    .replace(/<meta\s+name="twitter:[\s\S]*?>\s*/gi, "")
    .replace(/<script\s+type="application\/ld\+json">[\s\S]*?<\/script>\s*/gi, "");
}

function jsonLdFor(route) {
  const org = { "@type": "Organization", name: "CalculateKaro", url: `${BASE}/` };

  if (route.view === "home") {
    const calcRoutes = routes.filter((r) => r.view !== "home");
    return [
      {
        "@context": "https://schema.org",
        "@type": "WebSite",
        name: "CalculateKaro",
        url: `${BASE}/`,
        description: route.description,
      },
      { "@context": "https://schema.org", ...org, logo: DEFAULT_OG },
      {
        "@context": "https://schema.org",
        "@type": "ItemList",
        name: "CalculateKaro calculators",
        itemListElement: calcRoutes.map((r, i) => ({
          "@type": "ListItem",
          position: i + 1,
          name: r.name,
          url: canonicalFor(r),
        })),
      },
    ];
  }

  const url = canonicalFor(route);
  const blocks = [
    {
      "@context": "https://schema.org",
      "@type": "WebApplication",
      name: route.name,
      url,
      applicationCategory: route.appCategory ?? "FinanceApplication",
      operatingSystem: "Web",
      description: route.description,
      offers: { "@type": "Offer", price: "0", priceCurrency: "INR" },
      publisher: { "@type": "Organization", name: "CalculateKaro" },
    },
    {
      "@context": "https://schema.org",
      "@type": "BreadcrumbList",
      itemListElement: [
        { "@type": "ListItem", position: 1, name: "Home", item: `${BASE}/` },
        { "@type": "ListItem", position: 2, name: route.name, item: url },
      ],
    },
  ];
  if (route.faq?.length) {
    blocks.push({
      "@context": "https://schema.org",
      "@type": "FAQPage",
      mainEntity: route.faq.map((f) => ({
        "@type": "Question",
        name: f.q,
        acceptedAnswer: { "@type": "Answer", text: f.a },
      })),
    });
  }
  return blocks;
}

function headFor(route) {
  const url = canonicalFor(route);
  const img = ogImageFor(route);
  const t = escapeHtml(route.title);
  const d = escapeHtml(route.description);
  const jsonLd = JSON.stringify(jsonLdFor(route), null, 2);
  return [
    `<title>${t}</title>`,
    `<meta name="description" content="${d}" />`,
    `<link rel="canonical" href="${url}" />`,
    `<meta property="og:type" content="website" />`,
    `<meta property="og:title" content="${t}" />`,
    `<meta property="og:description" content="${d}" />`,
    `<meta property="og:url" content="${url}" />`,
    `<meta property="og:site_name" content="CalculateKaro" />`,
    `<meta property="og:locale" content="en_IN" />`,
    `<meta property="og:image" content="${img}" />`,
    `<meta property="og:image:alt" content="${escapeHtml(route.name === "CalculateKaro" ? "CalculateKaro — free India personal-finance calculators" : route.name + " — CalculateKaro")}" />`,
    `<meta name="twitter:card" content="summary_large_image" />`,
    `<meta name="twitter:title" content="${t}" />`,
    `<meta name="twitter:description" content="${d}" />`,
    `<meta name="twitter:image" content="${img}" />`,
    `<script type="application/ld+json">\n${jsonLd}\n</script>`,
  ].join("\n    ");
}

// The static fallback rendered inside #root (replaced by React on mount).
function seoContentFor(route) {
  const parts = [];
  // Visible breadcrumb (real <a> links) on every calculator page — crawler- and
  // no-JS-user-facing; JSON-LD BreadcrumbList mirrors it in headFor.
  if (route.view !== "home") {
    parts.push(
      `<nav class="breadcrumb" aria-label="Breadcrumb"><a href="/">Home</a> › ` +
        `<span aria-current="page">${escapeHtml(route.name)}</span></nav>`,
    );
  }
  parts.push(`<h1>${escapeHtml(route.h1)}</h1>`);
  parts.push(`<p>${escapeHtml(route.intro)}</p>`);
  if (route.body?.length) {
    parts.push(route.body.map((p) => `<p>${escapeHtml(p)}</p>`).join(""));
  }
  if (route.article) {
    const a = route.article;
    parts.push(
      a.sections.map((x) => `<h2>${escapeHtml(x.heading)}</h2>` + x.paragraphs.map((t) => `<p>${escapeHtml(t)}</p>`).join("")).join("") +
        `<h2>Sources</h2><p>Rates and rules checked on ${escapeHtml(a.asOf)}.</p><ul>` +
        a.sources.map((x) => `<li><a href="${escapeHtml(x.url)}" rel="noopener">${escapeHtml(x.text)}</a></li>`).join("") + `</ul>`,
    );
  }
  if (route.view === "home") {
    const links = routes
      .filter((r) => r.view !== "home")
      .map(
        (r) =>
          `<li><a href="/${r.slug}/">${escapeHtml(r.name)}</a> — ${escapeHtml(
            r.description,
          )}</li>`,
      )
      .join("");
    parts.push(`<ul>${links}</ul>`);
  } else if (route.highlights?.length) {
    const items = route.highlights.map((h) => `<li>${escapeHtml(h)}</li>`).join("");
    parts.push(`<ul>${items}</ul>`);
  }
  if (route.faq?.length) {
    const faq = route.faq
      .map((f) => `<h2>${escapeHtml(f.q)}</h2><p>${escapeHtml(f.a)}</p>`)
      .join("");
    parts.push(faq);
  }
  // Lateral cross-links to related calculators (descriptive anchor text).
  if (route.related?.length) {
    const rel = route.related
      .map((l) => `<li><a href="${l.href}">${escapeHtml(l.text)}</a></li>`)
      .join("");
    parts.push(`<h2>Related calculators</h2><ul>${rel}</ul>`);
  }
  if (route.view !== "home") {
    parts.push(`<p><a href="/">All CalculateKaro calculators</a></p>`);
  }
  return `<div id="seo-content">${parts.join("")}</div>`;
}

function renderRoute(route) {
  let html = stripSeo(template);
  html = html.replace(/<\/head>/i, `  ${headFor(route)}\n  </head>`);
  html = html.replace(
    /<div id="root">\s*<\/div>/i,
    `<div id="root">${seoContentFor(route)}</div>`,
  );
  return html;
}

async function writeRoute(route) {
  const html = renderRoute(route);
  if (route.slug === "") {
    await writeFile(join(DIST, "index.html"), html, "utf8");
    return "index.html";
  }
  const dir = join(DIST, route.slug);
  await mkdir(dir, { recursive: true });
  await writeFile(join(dir, "index.html"), html, "utf8");
  return `${route.slug}/index.html`;
}

function sitemapXml() {
  const today = new Date().toISOString().slice(0, 10);
  const urls = routes
    .map(
      (r) =>
        `  <url>\n    <loc>${canonicalFor(r)}</loc>\n    <lastmod>${today}</lastmod>\n` +
        `    <changefreq>${r.changefreq}</changefreq>\n    <priority>${r.priority}</priority>\n  </url>`,
    )
    .join("\n");
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`;
}

// dist/404.html: what nginx sends (with status 404) for an address that matches no page. Same
// shell as every page, marked noindex with no canonical; the SPA then shows its Page not found view.
function notFoundHtml() {
  const links = routes
    .filter((r) => r.view !== "home")
    .map((r) => `<li><a href="/${r.slug}/">${escapeHtml(r.name)}</a></li>`)
    .join("");
  const content =
    `<div id="seo-content"><h1>Page not found</h1>` +
    `<p>We could not find that address. It may have been mistyped or moved. Try one of these instead.</p>` +
    `<p><a href="/">See all calculators</a></p><ul>${links}</ul></div>`;
  let html = stripSeo(template).replace(/<meta\s+name="robots"[^>]*>\s*/gi, "");
  html = html.replace(
    /<\/head>/i,
    `  <title>Page not found | CalculateKaro</title>\n    <meta name="robots" content="noindex" />\n  </head>`,
  );
  return html.replace(/<div id="root">\s*<\/div>/i, `<div id="root">${content}</div>`);
}

const written = [];
for (const route of routes) written.push(await writeRoute(route));
await writeFile(join(DIST, "404.html"), notFoundHtml(), "utf8");
await writeFile(join(DIST, "sitemap.xml"), sitemapXml(), "utf8");

console.log(
  `prerender: wrote ${written.length} route page(s) → ${written.join(", ")} + 404.html + sitemap.xml`,
);
