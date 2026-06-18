# Calculator #1 (Car) — Round-1 feedback on the LIVE app (calculatekaro.in)

Captured 2026-06-18 from owner. Source = spoken feedback on the deployed v2.
Disposition legend: **[DECIDED]** do it · **[RESEARCH]** verify domain fact first ·
**[G1]** design + show options in the next mockup for sign-off.

## A. Site / navigation
1. **[G1]** This is calculator #1 of MANY on the site. Add a way to reach other
   calculators — a menu / nav / launcher. Owner wants to be shown options and pick.
   → propose nav patterns at G1 (top nav, sidebar launcher, home grid…).

## B. Naming
2. **[DECIDED]** Remove the user-facing **"v2"** from "Car Buy Calculator v2". Users
   don't care about version — only the data, its correctness, and the UI/UX. Keep
   version only in internal docs/commits/git.

## C. Domain model / correctness
3. **[RESEARCH]** Car-loan **interest rate** — confirm whether it is the SAME for a
   salaried person vs other actors (business/company/commercial). Owner suspects it
   may differ; not certain. → research bank pricing (personal vs commercial-vehicle
   loans) and make rate actor-aware if it genuinely differs.
4. **[RESEARCH]** **Purchase price differs by buyer type** — owner believes an
   individual pays less and a company pays "a little more" for the SAME car; that
   price delta should be modelled. → research the real mechanism (commercial/white
   vs yellow-board registration, corporate vs individual on-road components, fleet
   discounts) and report honestly even if it contradicts the assumption.
5. **[DECIDED+RESEARCH]** **Derive GST** instead of asking the user. → from car
   details (price + fuel + segment), compute 28% GST + the correct cess band.
6. **[DECIDED+RESEARCH]** **Derive road tax** instead of asking. → from car details
   (price + registration state). State-specific table needed.
   → Items 5–6 hinge on the "what car details does the user enter" fork (see OPEN Q1).
7. **[DECIDED]** **Lease rental** — give a sensible default (or 0). Don't force the
   user to know it up front.
8. **[DECIDED+RESEARCH]** **Tax rate is per-actor, not global.** Income/corporate tax
   differs by actor: company ~25.17%/22%, individual slab (up to 30% or less), LLP/
   firm 30%, etc. → move tax rate out of the global assumptions into each actor's own
   definition (per-actor default, still editable).
9. **[RESEARCH]** Owner asks me to **review the rest of the model autonomously** and
   surface anything else that's wrong, missing, or improvable.

## D. UI / UX
10. **[G1]** Move the **input section from the left sidebar to the TOP** (right after
    the "Car Buy Calculator" header). Make it **expandable/collapsible**.
11. **[G1]** Apply the **expand/collapse** pattern to other sections too where it
    improves UX (scenario cards, breakdown table, chart, assumptions).

## Process to follow (owner: "start with the process you set up earlier")
BA research (items 3,4,5,6,8,9) → **G1 mockup** showing nav options + top/collapsible
input + per-actor fields (items 1,5,6,7,8,10,11) for sign-off → TDD engine changes →
independent code review (FIX-FIRST) → rebuild + verify vs mockup → redeploy to
calculatekaro.in → update stale docs (V2-BUILD-SUMMARY/process-report say "deploy
blocked", but it is live).

## OPEN QUESTIONS (grill, one at a time)
- **Q1 (asked):** car-details derivation mechanism — attributes-only vs car make/model
  picker (car database) vs phased. Gates the entire input-model redesign + research scope.
