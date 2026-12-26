# Share-preview images

Every page (home, Compare, each calculator) has its own 1200x630 image at `/og/<slug>.png` (`home.png` for the root), used as `og:image` and `twitter:image`.

**Look (Abhay chose, 26 Dec 2026):** layout A "answer first", style 4 "Solid": solid blue, white text. Brand, page title, the question in words, the default answer in huge type, a small note, the page address. Chosen over a split card and a dark poster after a look at how other sites do it: Indian calculator sites ship a logo or nothing; the best generated examples use a big title plus one real number. Sample sheets: `calculatekaro/share-images/` in the project files.

**Where the content comes from (nothing hand-drawn):**
- `src/lib/share-card.ts` builds one card per page from its `seo.json` (title, intro) and, if the calculator defines it, its `shareAnswer`.
- `shareAnswer(inputs, result)` is optional on a calculator (see `sip`, `fd`). It runs on the calculator's default inputs, a fixed start date and the calculator's default horizon, so the picture never changes with the build date. Add one where the default result is the answer; without it the page gets the title and a one-line subtitle.
- `inrWords` (`src/lib/format.ts`) writes the amount as "₹56 lakh".

**After adding a calculator or changing a title, intro or answer:** run `npm run og` (needs Playwright's Chromium) and commit `public/og/`. `src/lib/share-card.test.ts` fails if a page has no PNG, a PNG is not 1200x630, or `src/lib/share-cards.json` no longer matches the pages. The PNGs are committed so `npm run build` needs no browser.

Colours are for these images only; the site keeps its own.
