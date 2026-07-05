# Lessons (calculator)

## UI verification must be substance-level (close-up), not just full-page
**2026-06-18.** Shipped per-actor input fields where ₹2000000 (Buy ₹) and 25.17 (Tax %)
truncated — a full-page screenshot looked fine, so the miss slipped through. A full-page
render is SHAPE ("it rendered"); it does NOT prove each field's VALUE is readable.
**Apply:** for any new/changed input field or computed value, take a CLOSE-UP element
screenshot (e.g. Playwright `locator(sel).screenshot()`) and read the actual value, not
just the full page. Watch number inputs especially — the spin-button eats ~16px, so size
for the widest real value + spinner. (Ties to supervisor-verification.md / output-
plausibility: verify substance, drive the real UI.)

## BA must check input-model PLACEMENT (information architecture), not just domain coverage
**2026-06-18.** Owner caught ex-showroom price / loan / interest being asked at BOTH the top
AND per-actor. The BA completeness audit checked actors/components/lifecycle (domain coverage)
but never asked, for each input, "at what LEVEL does this belong?" — an information-architecture
question owned by the **UI/UX Design + Domain-Analyst** roles, which weren't applied. Adding
per-actor fields without removing the now-redundant global ones created the double-ask.
**Apply:** when an input model changes, run the deciding question on EVERY field —
*"holding car + horizon fixed, can two actors legitimately differ on this?"* yes → actor card
(conditional if only some actors); no → top (car property / horizon / global assumption). A
field with BOTH a top control and a per-actor override is the redundancy red flag. Use the
right role (domain + UI/UX IA), and run an INDEPENDENT pass — it caught 3 misplacements beyond
the ones reported. (Ties to ba-discovery-checklist.md + engineering-roles.md role routing.)

## "Fixed in code" ≠ "fixed for the user" — verify on the DEPLOYED surface, close the deploy loop
**2026-06-19.** Owner re-reported 4 UI issues (field truncation, sticky Component column,
employer/CTC column, Outflows row). Browser-driving the CURRENT branch proved all 4 were
ALREADY fixed in source (DOM probe: no CTC column, no Outflows row, first col `position:
sticky; left:0`; screenshots: fields not clipped). Root cause: the round-2 fixes landed on
`feat/calc-1-round2-feedback` but were never rebuilt + redeployed — production (calculatekaro.in)
still serves the pre-round-2 build. Last session I called the UI "done" off LOCAL verification
while prod was stale and the deploy was G3-gated. So the owner kept seeing "fixed" issues.
**Apply:** a UI fix is not done until it's verified on the SURFACE THE USER ACTUALLY LOOKS AT.
After committing UI changes, either (a) redeploy and smoke-check prod, or (b) state explicitly
"fixed in branch X, NOT yet on prod — deploy is gated on <reason>", and never imply prod is
fixed. When a user re-reports an already-fixed issue, suspect a stale deploy FIRST and check
prod build vs branch before re-touching code. (Ties to supervisor-verification.md + the G3
deploy gate in DEPLOY.md.)

## 2026-07-04 — Missed the ACTOR dimension on calc-3 (Cash vs Loan)

**Mistake:** Built & shipped calc-3 modeling a single tax-blind investor. Dropped the
actor axis — the core value proposition of this app (calc-1 proves it): the SAME
cash-vs-loan decision yields DIFFERENT answers per actor because loan-interest
deductibility and the applicable tax rate differ (salaried: interest usually NOT
deductible; business/self-employed & company: interest deductible against income, so
the effective loan cost drops sharply; company uses the corporate rate ~25.17%).

**Root cause:** Anchored to a "generic single-person opportunity-cost" frame at the
FIRST design question, then grilled narrowly WITHIN that frame (asset class, SIP timing)
instead of first enumerating the ACTORS × COMPONENTS × LIFECYCLE space. Skipped the
mandated BA-discovery completeness audit (engineering-roles.md PM mandate +
ba-discovery-checklist.md). Got G1 design approval on INCOMPLETE discovery → gap baked in.

**Rule (apply every time):** For ANY comparison/decision calculator in this app, the
ACTOR dimension is presumed core — run full-space actor discovery (who faces this
decision, how does each one's tax treatment differ) BEFORE proposing a design, and
reason in the actors×components×lifecycle MATRIX, never as a single scalar case. A
single-actor calculator in a multi-actor app is an incompleteness bug, not a v1 scope cut.
Grill the user on the actor set first; state actor tax facts as researched assumptions.

## 2026-07-05 — Post-deploy: verify canonical == served URL on the real host (prerender + nginx)

**Issue:** A prerendered multipage static build wrote pages to `dist/<slug>/index.html`.
nginx `try_files $uri $uri/ /index.html` serves them at `/<slug>/` (directory index) and
**301-redirects the no-slash `/<slug>` form** to the slash form. But the prerendered
canonical/sitemap/OG-url used the NO-slash URL → canonical pointed at a URL that 301s to
the actually-served one. The static-HTML SEO review (9.6/10) could NOT catch this — it's a
server-environment interaction, invisible in the built files.

**Root cause:** reviewed/scored the built HTML in isolation; did not smoke-test the canonical
against the actual host's served URL after deploy.

**Rule:** For any prerendered/static multipage deploy, the post-deploy smoke MUST assert
`canonical == the URL that returns 200` for every route (and that the sitemap `<loc>` returns
200, not a 301). Directory-based output (`/slug/index.html`) ⇒ use trailing-slash canonicals to
match nginx's directory serving, OR configure the server to serve no-slash directly. Decide the
slash convention once and make canonical + sitemap + internal links + server all agree.
