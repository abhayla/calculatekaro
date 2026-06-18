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
