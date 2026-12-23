/**
 * Reads the build-loop tracker: the fixed plan (docs/roadmap/tracker.json) plus one small progress file per
 * calculator (docs/roadmap/progress/<id>.json). Splitting progress per calculator lets three calculator PRs
 * update their own file without ever conflicting on a shared one.
 */
export const PLAN_PATH = "docs/roadmap/tracker.json";
export const progressPath = (id) => `docs/roadmap/progress/${id}.json`;

/** readText(path) returns the file text, or null when the file does not exist. */
export function loadTracker(readText) {
  const plan = JSON.parse(readText(PLAN_PATH) ?? "null");
  if (!plan) throw new Error(`${PLAN_PATH} is missing`);
  const calculators = plan.calculators.map((row) => {
    if (row.kind !== "build") return row;
    const progressText = readText(progressPath(row.id));
    const progress = progressText === null ? {} : JSON.parse(progressText);
    return { ...row, status: "not_started", ...progress };
  });
  return { ...plan, calculators };
}
