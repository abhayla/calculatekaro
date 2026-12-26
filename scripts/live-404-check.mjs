// Checks a running site: every sitemap page answers 200 and an unknown address answers 404 with the
// not-found page. Usage: BASE_URL=https://calculatekaro.in npm run check:404 (default http://localhost:4173).
const BASE = (process.env.BASE_URL ?? "http://localhost:4173").replace(/\/$/, "");
const problems = [];

const sitemap = await (await fetch(`${BASE}/sitemap.xml`)).text();
const paths = [...sitemap.matchAll(/<loc>https?:\/\/[^/]+([^<]*)<\/loc>/g)].map((m) => m[1]);
if (paths.length === 0) problems.push("sitemap.xml lists no pages");

for (const path of paths) {
  const res = await fetch(`${BASE}${path}`);
  if (res.status !== 200) problems.push(`${path} answered ${res.status}, expected 200`);
}

for (const path of ["/no-such-page/", "/no-such-page", "/car-cost-calculator/nope/"]) {
  const res = await fetch(`${BASE}${path}`, { redirect: "manual" });
  const body = await res.text();
  if (res.status !== 404) problems.push(`${path} answered ${res.status}, expected 404`);
  else if (!/Page not found/.test(body) || !/noindex/.test(body)) problems.push(`${path} is 404 but not the not-found page`);
}

if (problems.length > 0) {
  console.error(`[check:404] ${BASE}\n - ${problems.join("\n - ")}`);
  process.exit(1);
}
console.log(`[check:404] ${BASE}: ${paths.length} pages answer 200, unknown addresses answer 404`);
