# Plan: build all remaining calculators, one by one
**APPROVED by Abhay, 23 Dec 2026** (v5, checked twice by fresh independent reviewers). His emphasis: calculators must be user friendly and very easy to use, so a failed user-friendly check blocks a calculator exactly like a wrong number.
Decisions already made by Abhay: run through the list without stopping for a design approval per calculator; every deploy still needs his approval in GitHub.

## 1. Summary (read this first)
- **Where the evidence lives:** `docs/calc-evidence/<calculator>/`, one file per step (research, spec, spec-review, scenarios, comparison, site-checklist, usability, review).
- **Research:** step 1. For every calculator I open 3 real calculators on the web, list every field they have, decide which we keep, and run the same 3 sample inputs on each site. Rules and rates come from official pages with dates.
- **Spec review before any code:** steps 2 and 3. Every field's behaviour (default, limits, blank, zero, effect, interactions) is written down and a fresh reviewer must pass it before a test or any code exists.
- **Tests first:** step 4. Test cases with a source on every case, one per scenario in the spec, are committed with a log of them failing, before any calculator code.
- **All scenarios tested after the build:** step 7. A numbered scenario list from the reviewed spec, plus a script that tries every option and every minimum, maximum, zero and blank. Each one runs in `compute`, in the real page and in Compare, and is ticked with its result.
- **Verification before going live:** steps 6 to 11 (reference cases, all scenarios, comparison, site checklist, user-friendly check, and a second fresh reviewer on the finished work), then your approval on every deploy, then live checks.
- **Time tables are by year and open into months,** for every calculator, through one shared component (section 3, row 13).
- **Same site rules for all:** one checklist (section 3) covering mobile, schema form, standard result, Workspace and share link, comparison of 2 to 5, tests, README and the simplicity rules. CI proves what it can; the rest is checked by the reviewer.
- **User friendly is its own step (10)** with its own pass/fail file.
- **Everything is comparable by default,** like the other calculators. Only two need your decision (section 2.2).
- **Added in v5 (section 15):** SWP is the pilot and the loop is fixed from what it teaches before Gratuity starts; saved reference results protect every existing calculator; optional real-person phone test before each deploy; Wave 2 order rechecked against Search Console; a live check that each new page really shows its default answer; "rates as of" dates on pages. 
- **Setup first:** Step 0 (the gate and tracker) and Step 0b (the shared year-by-month table). Wave 1 starts after both.
- **Steps cannot be dropped silently once Abhay switches on required checks (Step 0, one time).** A tracker file in the repo, not a chat, says what is next.
- **Honest limit:** CI proves a step happened, not that it was done well. Quality rests on a fresh reviewer who re-checks the numbers on the real websites, and on your deploy approval.
- **Merging:** you merge the Step 0 PR and switch on the required checks. After that I merge my own PRs, including Step 0b and every calculator, when checks are green and no reviewer has an open High or Medium finding. Merging puts nothing live. Deploy is your button.

## 2. What gets built
### 2.1 Proposal for you to accept: 5 items I would not build as separate pages
You asked for all calculators. These five overlap pages that already exist. Say "build it anyway" for any of them.
| # | Item | Proposal | Reason |
|---|---|---|---|
| 12 | Prepay home loan vs invest in SIP | Do not build a calculator. Ready-made comparison link (built 2026-12-25, `docs/roadmap/prepay-vs-invest.md`) | The existing pages did not answer it fairly: a SIP beside a loan is funded by the EMIs, not by spare money |
| 13 | Old vs new job offer | Defer. Better as a "compare two offers" mode inside Salary Take-home | Overlaps Salary |
| 15 | Buy or lease a car | Do not build | Car calculator already has lease mode |
| 17 | Child education cost | Merge into Retirement/FIRE as a goal mode | Low volume, same maths |
| 18 | Gold vs FD vs SIP | Do not build as a page. Compare page does it with a gold return typed into SIP | Duplicate |

### 2.2 The 13 I will build, in order
Order follows search volume. Ranks 4 onward have no measured volume, so their order is my judgement. After Wave 1 is live, Search Console data can re-order Waves 2 and 3.
Every one is **comparable** with FD and the others: it returns the standard result with monthly dated cashflows, a monthly timeline, and summary metrics. What those are:

| Wave | # | Calculator | Cashflows (negative = you pay, positive = you get) | Timeline |
|---|---|---|---|---|
| 1 | 1 | SWP | Invest at start; monthly withdrawals; balance left at the end | Remaining corpus each month |
| 1 | 2 | Gratuity | Gratuity received once at exit (nothing invested) | Gratuity earned so far, growing each month |
| 1 | 3 | CAGR | Start value out at start, end value in at the end | Smooth growth at the CAGR between the two |
| 2 | 4 | 8th Pay | Extra monthly pay after the revision, plus arrears (nothing invested) | Cumulative extra pay |
| 2 | 5 | PPF | Yearly or monthly deposits; maturity at 15 years | PPF balance |
| 2 | 6 | NPS | Monthly contributions; at exit the lump sum and the annuity payments | NPS corpus, then what is left after exit |
| 2 | 7 | XIRR | The dated cashflows the user types (rows) | Value implied at the XIRR |
| 2 | 8 | Emergency fund | Monthly saving until the target is reached | Fund balance |
| 2 | 9 | Retirement / FIRE (with child education as a goal mode) | Monthly saving until retirement; then monthly spending paid from the corpus | Corpus before and after retirement |
| 3 | 10 | Stock average price | Each buy (qty x price) paid; value at the current price at the end | Holding value at the entered current price |
| 3 | 11 | Sukanya Samriddhi | Yearly deposits for 15 years; maturity at 21 years | SSY balance |
| 3 | 14 | Home loan balance transfer | EMIs on the old loan versus the new loan plus switching fee, as a liability like Home Loan | Outstanding loan, negative |
| 3 | 16 | No-cost EMI real cost | EMIs paid; the discount you give up shown in the breakdown | Outstanding amount, negative |

**Two where comparison could mislead (your decision):**
- **Gratuity and 8th Pay:** you invest nothing, so "return" and "XIRR" mean nothing and a "winner by return" would be silly. **My recommendation:** keep them comparable on money received and value over time, show return as "n/a", and exclude them from the winner highlight for return. This may need a small contract change (a result with zero invested); Step 0 checks it, and if it is needed I ask you one question before Gratuity.
- If you would rather not allow even that, they become standalone like Salary Take-home (their own page only).

## 3. One checklist for every calculator (the site's requirements)
Saved as `docs/roadmap/SITE-CHECKLIST.md`, copied into the PR, and filled in `site-checklist.md` per calculator with pass/fail and evidence for each row.
| # | Requirement (source) | How it is checked |
|---|---|---|
| 1 | Mobile first: no sideways scroll at 360 and 390px, 16px inputs, 44px taps, tables scroll inside their card, readable chart labels (project rule 0) | Mobile audit (Step 0 extends it beyond overflow) plus screenshots |
| 2 | Own folder, self-registering, no import from another calculator (rule 1) | Existing registry tests |
| 3 | Inputs declared as a schema, form auto-generated, no hand-built form, Indian defaults and lakh/crore format, works with zero edits (rule 2) | Contract tests and reviewer |
| 4 | Pure `compute`, validates inputs, clear errors (rule 3) | Schema validation tests |
| 5 | Standard result: dated monthly cashflows, timeline, summary (invested, final value, gain, XIRR, post-tax, real value, liquidity, risk), non-empty breakdown (rule 4) | Existing contract test |
| 6 | Workspace: add twice with different inputs, global assumptions and per-calculator overrides, save and share link round-trip (rule 5) | Registry and workspace tests |
| 7 | Compare with FD and with 2 to 5 mixed calculators: metric table, winner by metric, overlaid chart, cashflow table (rule 6) | Existing comparison test, plus a new 5-instance test per calculator (`comparison.md`) |
| 8 | Reference-value tests with sources, contract test, registry test, README with inputs, formula, assumptions (rule 7) | Loop gate |
| 9 | No pair-specific logic, no single-number result, no maths in UI components, no calculator-specific change to Workspace (Don'ts) | Reviewer reads the diff |
| 10 | Simplicity: user's numbers as typed, no duplicate fields, no figure shown twice, no field cap, keep it simple (`SIMPLICITY.md`) | Reviewer and the existing simplicity test |
| 11 | Own page: slug, title, H1, intro, FAQ, related links, sitemap, in the nav and home list (`seo.json`) | Catalogue test, deploy smoke check |
| 12 | Tax year and "not tax advice" note where tax applies; "Rates as of <date>, source" shown for any rate or rule (section 15, item 6); Zerodha referral flag only for securities (`securitiesExposure`) | Reviewer |
| 13 | Any table over time is grouped by year and opens into months, like Home Loan and Under-construction. One shared component fed by the standard result; no calculator builds its own (see 3.1) | Automated: a test fails if a calculator file hand-builds a year table; each calculator's test renders its default result and checks a year row opens to at most 12 month rows |

### 3.1 Year-by-month tables, and the existing calculators (proposal for you)
Today Home Loan, Apartment and Under-construction each have their own hand-made year table with a plus button for months (three copies of one idea), and the Compare page shows a flat list of monthly rows. Thirteen more copies would break the project rule against calculator-specific UI.
**Proposal (Step 0b):** build one shared year-by-month table driven by the standard result (monthly timeline and cashflows grouped by calendar year; balances show the year-end value, flows are summed), with optional extra columns a calculator supplies. Move Home Loan, Apartment, Under-construction and the Compare cashflow table onto it, with their current tests as proof nothing changed. FD, SIP and the others on the default result get it automatically. Any of Car, Salary, Cash vs Loan, Credit card or Rent vs Buy that show a time table are listed in the tracker and moved in the same PR if small, otherwise in their own PR.
**Alternative:** leave the old pages alone and apply the rule to new calculators only. I recommend the refactor, because row 13 cannot be checked automatically otherwise.


## 4. The loop, per calculator (12 steps)
Folder for evidence: `docs/calc-evidence/<id>/`. Steps 1 to 3 finish before any test or code exists. Nothing moves to the next step until the one before it passes.
1. **Research** -> `research.md`. Open 3 real calculators on the web (for example Groww, ClearTax, a bank or the official source). Record URLs and dates, every field each has, which we keep or drop and why, their results for the same 3 sample inputs, and the official source for any rule or rate. Also the 3 pages that rank for the search words, for our title.
2. **Spec: what every field does** -> `spec.md`. For each field: label and unit, default, minimum and maximum, what happens when it is blank or zero, when it is shown or hidden, how it changes the result, and how it interacts with other fields (for example "stops the withdrawals when the corpus runs out"). Plus the formula, the cashflows and timeline (section 2.2), out of scope, and a numbered **scenario list** (S1, S2, ...) covering every option of every select and toggle, minimum, maximum, zero and blank per field, each interaction, and each early-end or run-out case. The year-by-month table is part of the spec.
3. **Spec review gate** -> `spec-review.md`. A fresh reviewer who has not seen my reasoning reads `research.md` and `spec.md` and checks that every field behaviour is stated and unambiguous, nothing contradicts the competitors or the official rule, nothing is missing from the scenario list, and the simplicity rules hold. The verdict must be PASS and carry the sha256 of `spec.md`. **No test and no code is written until it passes.** If the spec changes afterwards, the hash no longer matches, the gate fails, and the spec needs a new review.
4. **Tests first** (the spec template now has a "Standard behaviours" section to answer in the first draft; at step 7 write `scenario-pages.json` and run `npm run scenarios -- <id>`; at step 6 or 7 create the calculator's saved reference file and its ledger line, see `docs/calc-evidence/_template/README.md`) -> `src/calculators/<id>/<id>.test.ts` and `red-run.txt`, committed after the spec review and before any other file in the folder. At least 5 reference cases, each with a `source:`; at least 1 derived by hand from the formula; one test per scenario ID from the spec; edge cases; a believable-range check on the headline number. `red-run.txt` shows the tests failing before code exists, and the gate checks that every test name in `red-run.txt` is still in the final file (no test removed or renamed): keep the names in `red-run.txt` exactly as written in the final tests, word for word. Tests may be added during steps 5 and 6, each tagged with a scenario ID or `extra`.
5. **Implement** -> `index.ts`, `README.md`, `seo.json`. Maths only in `compute`; form from the schema; the time table uses the shared year-by-month component; no custom screen unless the contract cannot do it.
6. **Run against the reference cases** -> all green. A difference from a website beyond rounding goes in `research.md` as "differences" with who is right. A reference value is never edited to pass; it needs a new source in the same commit.
7. **All-scenarios run** (do this last, after merging the latest integration branch; any later change to shared code invalidates it) -> `scenarios.md`. "All scenarios" means the numbered list in the reviewed spec, not every possible number. A script (`scripts/scenario-matrix.mjs`) also generates, from the input schema, every option of every select and toggle and the minimum, maximum, zero and blank of every field, runs each through `compute` and the contract checks, and fails on NaN, infinity, negative where impossible, or an error without a message. Then each spec scenario is run in three places: `compute`, the real page at 390px (Playwright, with a screenshot for the interesting ones), and Compare (added twice, with FD, with 4 others, share link reopened). Every scenario ID is ticked with its result. The gate fails if an ID from the spec is missing, unticked or failed.
8. **Comparison check** -> `comparison.md`. Pass/fail on: table filled, winner highlight sensible, chart overlays, no "n/a" where a number should be, return metrics handled as decided in 2.2.
9. **Site checklist** -> `site-checklist.md`: section 3, every row pass or fail with evidence. Any fail blocks the PR.
10. **User-friendly check** -> `usability.md`, its own pass/fail list, all must pass:
    - Opening the page with no edits shows a believable result (default case).
    - Every field has a plain label, unit and a one-line help in words an Indian saver uses; no unexplained jargon.
    - Numbers use lakh/crore style; amounts, percents and years use the right phone keyboard.
    - Wrong input gives a message that says what to fix; extreme input never shows NaN, blank or a broken layout.
    - The headline answers the user's question in one sentence above the detail.
    - One change in a field updates the result instantly; no Calculate button.
    - Any table over time is by year and opens into months.
    - 390px screenshot shows the answer without scrolling past the form twice.
    - Field count against the 3 competitors, with a reason for each extra field.
    The automatable ones (16px, 44px, extreme input, no overflow, year-by-month) are in the audits; the rest are judged by the reviewer from the screenshot and by using the page.
11. **Independent review of the finished work** -> `review.md`. A different fresh reviewer gets spec, research and the diff. It re-runs the 3 sample inputs on the competitor sites itself and writes a side-by-side table (site, inputs, their output, our output), re-checks sections 3 and 10, and spot-checks 5 scenarios in `scenarios.md` by running them. High and Medium findings are fixed and re-checked by another fresh reviewer.
12. **PR, merge, tracker** -> draft PR with boxes 1 to 11 ticked (the PR is step 12 itself), gate green, tracker row moves to `merged`. The deploy workflow moves it to `live`. 14 days later a scheduled issue asks for the Search Console numbers (`measured`).

## 5. How steps cannot be dropped
| Check | How | Automatic? |
|---|---|---|
| Evidence exists | New workflow `loop-gate.yml` (no docs ignore; `validate.yml` also runs on markdown-only and docs-only changes, so it can be a required check) runs `scripts/loop-gate.mjs`. Fails if any evidence file (research, spec, spec-review, red-run, scenarios, comparison, site-checklist, usability, review) is missing, empty or lacks its required headings | Yes |
| Research is real | `research.md` must list 3 different https sites and dates; every test case must have a `source:`; sample outputs must be present | Presence only. Whether the numbers were truly copied is checked by the reviewers, steps 3 and 11 |
| Spec reviewed, then tests, then code | Gate reads the PR commits in order (it runs while the PR is open, before squash): `research.md` first, then the commit adding `spec.md` and a PASS `spec-review.md` comes first; then the commit adding the test file and `red-run.txt`; only then the first commit touching `index.ts`. `spec-review.md` carries the sha256 of `spec.md`; if the spec changes later the hash no longer matches and the gate fails | Yes (shows order and an unchanged spec, not review quality; a fake red log or a rubber-stamp review is possible, so the final reviewer reads both) |
| All scenarios ran | Results are written by a runner, not typed: `scripts/scenario-matrix.mjs` and a Playwright run write `scenarios.json` (scenario ID, place: compute, page or Compare, what was asserted, pass or fail, the commit sha it ran on, a screenshot path for page runs). `scenarios.md` is generated from it. Gate fails if a spec scenario ID has no result for all three places, any result failed, or the sha is not the PR head | Yes (proves each listed scenario ran on this code; whether the list is complete is the spec reviewer's job) |
| Year-by-month tables | Test in section 3 row 13: a source scan fails on hand-built year tables (`byYear`, `Months of` outside the shared component); each calculator's default view must render at least one year row whose button expands to the real months of that year inside the horizon (not empty, at most 12) | Yes |
| Checklist | PR template gets boxes for steps 1 to 11; gate runs on `opened, synchronize, edited, reopened` so ticking a box re-runs it; fails if any box is unticked | Yes (a box can be ticked falsely; the evidence check backs it up) |
| Tracker is the truth | `docs/roadmap/tracker.json` is the fixed plan (only Abhay changes it); each calculator's progress is its own small file `docs/roadmap/progress/<id>.json` (`status`, `step`, `liveOn`), so three PRs never edit the same file. A PR may move only its own calculator forward one state and may not touch other rows (gate compares with the tracker on the PR's base branch). After a deploy, a tracker-only PR with the date moves rows from `merged` to `live` (the deploy workflow does not write it yet; the 14-day Search Console issue starts from that date). A calculator is `blocked` only if Abhay lists it in `docs/roadmap/blocked.json`; no PR can change that file or set the status | Yes |
| Cannot skip ahead | The pilot (SWP) goes first and alone. After it is merged (Abhay said yes on 2026-12-23 to three at a time), the gate fails a PR that starts calculator N while three or more calculators ranked before it are unfinished (not `merged`/`live`, and not listed in `blocked.json` by Abhay). So the next three in list order may run together, never a fourth. Read from the PR's base branch, not the PR | Yes |
| Gate cannot be weakened | The workflow runs the gate script from `main`, not from the PR. The workflow uses plain `pull_request` (GitHub blocks `pull_request_target` on public repositories from 2 Dec 2026 unless an Actions policy allows it), so GitHub runs the workflow file from the PR itself: a PR could edit the workflow to skip the guard. The gate scripts are still taken from `main`. This is a speed bump, not a lock; the lock is that Abhay merges any PR that touches the checks. A guard step in the same required job fails any PR that changes `scripts/loop-*.mjs`, `scripts/rules-check.mjs`, `.github/workflows/`, the PR template, `LOOP.md`, `SITE-CHECKLIST.md` or `blocked.json`, with no label or comment that can switch it off. Such a change can only be merged by Abhay himself as repo admin. The tracker is not guarded this way (every calculator PR updates its own row); the gate limits it to that row | Yes, once Abhay enables the required `loop-gate` check |
| Existing gates | Tests, build, mobile **overflow** audit (it does not check 44px taps or 16px inputs today; Step 0 adds those checks and one pass with extreme input), calculator contract, registry and FD comparison, "every calculator has a page" | Already automatic |
| Fresh reviewers | Two per calculator: one on the spec (step 3), a different one on the finished work (step 11), each with the plan's checklist; the reports are committed | Gate checks the files exist; **independence is by instruction only and cannot be proven** |
| Abhay's approval | Required status checks `validate` and `loop-gate` (no required pull-request review, so the loop runs without stopping), and the Deploy environment reviewer | Abhay sets the check once in GitHub settings (I cannot; Step 0 gives him the exact taps and I verify afterwards). **Honest limit:** my pull requests are opened under Abhay's GitHub login, so GitHub cannot tell him from me and cannot ask him to approve my PRs. A rule like "owner must approve" or an owner-only label would be forgeable by me or would block everything, so I use the hard-fail guard instead |

**Cannot be enforced automatically, said plainly:** whether research was thorough, whether a reference value is right, whether the reviewer really looked, whether the page is pleasant to use, whether a law changed. For these, the defence is the independent re-check and your approval at deploy.

## 6. Reference values and rules that change
- **Where reference values come from:** (a) the 3 real calculators run with the same inputs; (b) official examples (a government notice, AMC factsheet, bank page); (c) hand-derived from the published formula. Each case says which.
- **Never from memory.** Rates, limits and dates are read from the source on the day and written with the URL and date.
- **Each rule lives once** in `src/calculators/core/*-constants.ts` with `source` and `checkedOn`. A scheduled workflow opens a GitHub issue when `checkedOn` is older than 90 days (each constant must also carry the source URL and the quoted value, so bumping the date alone is visible in review). The issue is labelled and assigned to you, and on fixed dates (1 Jan, 1 Apr, 1 Jul, 1 Oct for small-savings rates; the week after the Budget). It cannot tell whether a rule changed; it only forces a recheck. A second scheduled job opens a "measure" issue 14 days after each calculator goes live.
- **Known moving rules (checked 23 Dec 2026):**
  - PPF and Sukanya rates are set every quarter. 7.1% PPF is unchanged for Oct-Dec 2026 per [Business Today, 30 Sep 2026](https://www.businesstoday.in/personal-finance/story/small-savings-scheme-interest-rates-unchanged-for-q3-fy27-check-ppf-scss-ssy-rates-558892-2026-09-30). The Jan-Mar 2027 announcement is due around 31 Dec 2026, so PPF and SSY must read the official notice on the day they are built.
  - Gratuity: labour codes in force since 21 Nov 2025, one-year eligibility for fixed-term staff, wage definition (basic plus DA, at least 50% of pay). Sources to confirm against the [labour ministry FAQs](https://labour.gov.in/en/faqs-labour-codes). Exempt-from-tax limit to be re-read from the Income Tax Act source at build time.
  - 8th Pay: fitment factor and report date are not decided; [Business Today, 14 Aug 2026](https://businesstoday.in/personal-finance/story/8th-pay-commission-18-month-deadline-ends-in-may-2027-what-happens-next-549222-2026-08-14) puts the 18-month deadline at May 2027. The calculator takes the fitment factor as the user types it, shows it as an estimate, and carries a "review by" date.
  - NPS: PFRDA's December 2025 change (up to 80% lump sum, annuity at least 20% for non-government subscribers), per [Business Today, 17 Dec 2025](https://www.businesstoday.in/personal-finance/retirement-planning/story/pfrda-eases-nps-exit-rules-for-non-government-subscribers-lowers-mandatory-annuity-to-20-507010-2025-12-17). Confirm against the PFRDA circular before use.
  - Tax on SWP, CAGR, XIRR gains: the capital gains rates sit in `tax-constants.ts`; the Budget on 1 Feb 2027 triggers a sweep of every calculator that uses them (tracker item with that date).

## 7. What catches a wrong design now that there is no mock-up
1. Design is mostly decided by rules: auto-generated form, one result layout, the five simplicity rules, the field table in `research.md`. A custom screen is allowed only if the form cannot do the job, and then it is treated as a contract extension.
2. The reviewers judge the spec first and later the 390px screenshot against a fixed checklist: field count vs the 3 competitors and a reason for each extra field; no figure shown twice; plain Indian labels; defaults give a sensible first result; the headline number is believable; empty and extreme inputs behave.
3. Abhay sees the phone screenshots of each calculator in the pull request and in one summary after each wave, before he approves the deploy. If he dislikes one, it is fixed before deploy, and the rule that caught nothing gets added to the checklist.
4. Anything that needs a new kind of input or a layout the form cannot do stops the loop for that calculator and asks Abhay one question.

## 8. Merging and deploying
- **Merge:** one pull request per calculator (one logical change). After Step 0 is merged and the required checks are on, I merge my own PR when: loop gate green, validate green, mobile audit green, reviewer has no open High or Medium finding. This is reversible because merging does not publish anything. If you prefer to merge yourself, say so when you approve this plan.
- **Deploy:** only through the manual Deploy button with your approval (existing workflow, includes route smoke check and automatic rollback). Proposed rhythm: one deploy per wave, so about five approvals for the 13 calculators. You can ask for any single calculator earlier.
- **Post-deploy checks:** every sitemap route returns 200 and the live title matches the build (both exist today). To add in Step 0: the H1 matches, the route-count floor (hard-coded 11) comes from the build's own sitemap, and the mobile audit can run against the live address (it needs a `BASE_URL` switch; today it starts its own local server). The deploy workflow also runs the loop gate, so a red gate cannot ship. The cloud session cannot reach calculatekaro.in, so these run on GitHub's servers inside the deploy workflow.
- **After live:** submit the sitemap in Search Console; the `measured` step at 14 days.

## 9. When a step fails
- A failing test, build or audit: use the project's fix-loop and systematic-debugging routines, re-running only what failed. After 3 failed fixes I stop that calculator, mark it `blocked` in the tracker with the reason, and report to you. I do not move on and I do not weaken a test. If a calculator stays blocked for 7 days I ask you: keep, change or abandon.
- Research cannot find 3 usable sites, or two sites disagree on a rule: the official source decides; if there is none, I ask you one question.
- Spec review fails: fix the spec and get a new review; no tests or code until PASS.
- A scenario fails in step 7: fix the code (or, if the spec was wrong, change the spec and re-review it), then re-run the whole list.
- A reviewer finds a High or Medium: fix, then a different fresh reviewer re-checks.
- Gate fails on a missing step: do the step; never edit the gate in the same PR. Changing the gate needs your approval.
- A rule changed mid-build: update the constants file, the test source and the date in the same PR.

## 10. Resuming in a new session
1. Read `docs/roadmap/tracker.json` and project memory (`next-calculators-roadmap`).
2. `npm run loop:status` prints the next calculator and the first missing step.
3. Continue from there; the tracker and the evidence files are the memory, not the chat.
4. Every session updates the tracker in the same commit as its work, and the gate refuses a PR whose tracker row contradicts the files.

## 11. Existing open work
- **PR 42 (SWP)** has: 5 inputs, compute, tests, SEO file, gain-only tax. It lacks: `research.md` with 3 sites and sample runs, `spec.md` with the field-by-field behaviour and scenario list, its spec review, test cases with sources (existing tests need a source added to each), evidence that tests were committed first (they were not; the gate script carries one named exception, `swp`, for the commit-order check only, and the final reviewer re-checks its numbers against the sites instead), phone screenshots, the all-scenarios run, the year-by-month table (it would use the shared component), the independent review and the tracker row. Its compute and tests stay; the spec review comes first, then the tests are checked against the reviewed spec.
- **PR 41 (price growth field)** is outside this loop; it waits for your yes to merge.

## 12. Step 0: set up before the first calculator (one PR)
`scripts/loop-gate.mjs` (run from main; the required headings of each evidence file are written in `LOOP.md`, and the spec-review file must name the sha256 of `spec.md`), `.github/workflows/loop-gate.yml` (no path filter, so a docs-only PR is still checked), updated PR template, the gate guard job, mobile audit extended (16px inputs, 44px taps, extreme-input pass, live `BASE_URL`), a contract check for standalone calculators (see risk below), `docs/roadmap/tracker.json` (all 18 rows, decisions from section 2) and `docs/roadmap/SITE-CHECKLIST.md` (section 3), `npm run loop:status`, the scheduled "rules checked" workflow, `scripts/scenario-matrix.mjs`, saved reference results for every existing calculator (section 15, item 3), and a short `docs/roadmap/LOOP.md` that holds section 4 as the single written version of the loop. The ranked list in the project files becomes a pointer to the tracker.

## 12b. Step 0b: shared year-by-month table (one refactor PR, after Step 0, proposal in 3.1)
I merge it myself once checks are green (it touches no gate file).
One component in `src/components/`, driven by the standard result, plus the test that fails when a calculator hand-builds a year table. Home Loan, Apartment, Under-construction and the Compare cashflow table move onto it with their existing tests unchanged as proof. Wave 1 starts after this is merged, and Gratuity starts only after the SWP pilot review (section 15, item 1). Any other existing calculator with a time table gets a tracker row `year-table: pending` and its own small PR before Wave 2 starts.

## 13. Open question for Abhay
Approving this plan includes the merge rule in section 8, the wave-based deploys, and (unless you say otherwise) the year-by-month refactor in 3.1. Anything else is a question one at a time, after approval.

## 14. Known risks I cannot remove
- **Contract fit.** Every registered calculator must return a monthly timeline and an after-tax layer and is tested against FD (`registry.test.ts`). Gratuity and 8th Pay invest nothing (see 2.2). Salary got a `standalone` flag for this. Step 0 checks what that flag still demands; if the contract needs a change, I stop and ask you one question before Gratuity.
- **Fake research and copied numbers** cannot be detected by CI. Defences: the by-hand case, the reviewer's side-by-side table, the reviewer's re-run on the live sites, and your deploy approval.
- **Reviewer independence** is by instruction only. Defence: reviewer sees spec, research and diff, not my reasoning, and a second fresh reviewer re-checks any High finding.
- **Law and rate changes** can only be caught by the recheck issues, not by a machine.
- **Wave 2 and 3 order** rests on judgement because there is no search data for them.
- **A reviewer can be careless or copy the spec hash.** The hash proves the spec did not change after review, not that the review was good. The second reviewer, who sees the finished work, reads both reviews.

## 15. Added in v5 (approved together with the plan)
1. **SWP is the pilot.** SWP goes through all 12 steps first. Before Gratuity starts I write `docs/roadmap/pilot-review.md`: what the checks caught, what a reviewer or you would still have found that no check caught, and what in the loop, gate or checklist changes because of it. The fixes are merged first, as a gate-guarded PR you merge yourself. Gratuity does not start before that.
2. **Phone try of SWP: optional, nothing waits for it (changed 23 Dec 2026).** Abhay told us not to stop work for his approvals, and the deploy approval is the only thing he is still needed for. If Abhay sends his own words on trying SWP on his phone, they are saved in `docs/roadmap/pilot-phone-test.md` and fixed as a follow-up; if not, nothing is blocked. No gate looks for this file.
3. **Saved reference results for every existing calculator** (Step 0). For each current calculator, `compute` is run on a fixed set of inputs (its defaults plus four variants) and the full result is saved as a reference file. A test fails if any number changes. A change is allowed only when the PR also adds a line to `docs/calc-evidence/golden-changes.md` with the reason, and the final reviewer must agree with that reason. This stops a new calculator, a shared change like the year table or a rate update from silently moving another calculator's numbers.
4. **Optional (your choice each wave): real people before each deploy.** For each wave, 2 or 3 people who have not seen the page try it on a phone, each with one question to answer ("how much monthly income can 50 lakh give you for 20 years?"). You arrange it; I give you the questions and a place to write what they stumbled on. Automated reviewers cannot replace this. If you skip it, the deploy approval still goes ahead.
5. **Recheck the Wave 2 order before it starts.** Ranks 4 onward have no search numbers. Before Wave 2 you send me a Search Console export for calculatekaro.in (or Google Keyword Planner volumes for the 6 Wave 2 names) and I re-order Wave 2 and 3 from real data. If there is no export, I keep the current order and say so.
6. **My own additions, two real gaps only:**
   - **Live answer check.** The deploy smoke check today only proves a page loads and has the right title. Add a step on GitHub's servers that opens each new page, reads the default headline number and compares it with the number in the saved reference result. A page that loads but shows nothing, or a wrong number, fails the deploy and rolls back.
   - **"Rates as of" on the page.** Any calculator that depends on a government rate or rule (PPF, SSY, NPS, 8th Pay, Gratuity, tax) shows "Rates as of <date>, source" from the same constants file the maths uses, so a stale rate is visible to the user and to the recheck job. Added to checklist row 12.

## 16. Gate details added while building Step 0 (23 Dec 2026)
Found by the independent review of the gate PR and fixed before merge: empty evidence files fail; a PR ready for review must have its row `merged` and code of a half-built calculator fails the deploy check; every spec scenario ID must appear in a test name; no `skip`, `only` or `todo` in the calculator's tests; the failing run must list at least 5 tests and one per scenario; any `src/` change counts as code for the commit-order rule; maintenance PRs on merged calculators skip the order check; `scenarios.json` is tied to a hash of the calculator and the shared code (`src/calculators/core`, `src/lib`, `src/components`).
