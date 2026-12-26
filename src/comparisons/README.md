# Ready-made comparisons

One JSON file per comparison. Dropping a file in adds, with no other code:
- a shareable Workspace state (`instances`: calculator id, card name, inputs; `horizonYears`),
- its own address `/<slug>/` (a plain path, not a `#fragment`, so search engines can index it),
- static page text for crawlers (`title`, `description`, `h1`, `intro`, `highlights`, `body`, `faq`, `related`, written into `dist/<slug>/index.html` by `scripts/prerender.mjs`),
- a sitemap entry and a home-page list row.

The page fields are the same ones a calculator's `seo.json` carries. The same text is rendered under the comparison on screen (`ComparisonAbout` in `WorkspaceView.tsx`). Page text states the scenario (inputs), never advice or a verdict; a test checks stated numbers against the inputs.

Links already shared as `/compare-investments/#w=...` keep working: a `#w=` on a comparison address also wins over the declared cards.

Code: `src/lib/ready-made-comparisons.ts`.
