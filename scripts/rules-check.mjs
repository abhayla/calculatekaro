// Daily check that forces a recheck of rules and rates (docs/roadmap/LOOP.md section 6). It cannot tell whether a
// rule changed; it only opens GitHub issues so a human or Claude rereads the official source.
//   node scripts/rules-check.mjs            prints the issues that should exist today as JSON
// The workflow .github/workflows/rules-check.yml creates the ones that do not exist yet.
import { readdirSync, readFileSync, existsSync } from "node:fs";
import { loadTracker } from "./loop-tracker.mjs";

export const STALE_DAYS = 90;
export const MEASURE_AFTER_DAYS = 14;
/** Month-day dates when small-savings rates (PPF, SSY, NPS-related notices) are announced, and the day after the Budget. */
export const FIXED_REVIEWS = [
  { monthDay: "01-01", title: "Recheck small-savings rates (Jan-Mar quarter)" },
  { monthDay: "04-01", title: "Recheck small-savings rates (Apr-Jun quarter)" },
  { monthDay: "07-01", title: "Recheck small-savings rates (Jul-Sep quarter)" },
  { monthDay: "10-01", title: "Recheck small-savings rates (Oct-Dec quarter)" },
  { monthDay: "02-02", title: "Post-Budget sweep: recheck every tax rate and limit" },
];

const dayNumber = (iso) => Math.floor(Date.parse(`${iso}T00:00:00Z`) / 86_400_000);

export function ruleChecks(constantsText) {
  const out = [];
  for (const m of constantsText.matchAll(/id:\s*"([^"]+)"[^}]*?checkedOn:\s*"(\d{4}-\d\d-\d\d)"/gs)) out.push({ id: m[1], checkedOn: m[2] });
  return out;
}

export function plannedIssues(todayIso, constantsFiles, trackerRows) {
  const issues = [];
  const today = dayNumber(todayIso);
  for (const [file, text] of Object.entries(constantsFiles)) {
    for (const { id, checkedOn } of ruleChecks(text)) {
      const age = today - dayNumber(checkedOn);
      if (age > STALE_DAYS) issues.push({ title: `Recheck rule "${id}" (${file})`, body: `Last checked ${checkedOn}, ${age} days ago (limit ${STALE_DAYS}). Reread the source in the constants file, then update \`checkedOn\` and the quoted value in the same PR.` });
    }
  }
  for (const r of FIXED_REVIEWS) {
    if (todayIso.slice(5) === r.monthDay) issues.push({ title: `${r.title} ${todayIso.slice(0, 4)}`, body: "Scheduled recheck from docs/roadmap/LOOP.md section 6. Read the official notice, update the constants and their `checkedOn`, and run the saved reference results." });
  }
  for (const row of trackerRows) {
    if (row.liveOn && today - dayNumber(row.liveOn) >= MEASURE_AFTER_DAYS) {
      issues.push({ title: `Measure ${row.name}: Search Console numbers`, body: `${row.name} went live on ${row.liveOn}. Record impressions, clicks and average position in docs/calc-evidence/${row.id}/measured.md.` });
    }
  }
  return issues;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const dir = "src/calculators/core";
  const files = Object.fromEntries(readdirSync(dir).filter((f) => f.endsWith("-constants.ts")).map((f) => [`${dir}/${f}`, readFileSync(`${dir}/${f}`, "utf8")]));
  // Rules that live inside one calculator's folder register their date in that folder's rule-checks.ts.
  for (const folder of readdirSync("src/calculators")) {
    const path = `src/calculators/${folder}/rule-checks.ts`;
    if (existsSync(path)) files[path] = readFileSync(path, "utf8");
  }
  const tracker = existsSync("docs/roadmap/tracker.json") ? loadTracker((path) => (existsSync(path) ? readFileSync(path, "utf8") : null)).calculators : [];
  console.log(JSON.stringify(plannedIssues(new Date().toISOString().slice(0, 10), files, tracker), null, 2));
}
