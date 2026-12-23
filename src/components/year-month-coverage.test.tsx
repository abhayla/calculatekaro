import { fireEvent, render, within } from "@testing-library/react";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { defaultsFor } from "../calculators/core/schema-validation";
import { listCalculators } from "../calculators/core/registry";
import { toGlobals, defaultAssumptions } from "../calculators/core/workspace";
import { getCalculatorView } from "../calculators/core/views";

/**
 * Standing rule (docs/roadmap/LOOP.md section 3.1): anything that runs over time is shown as calendar years that open into
 * months, by the ONE shared table (src/components/YearMonthTable.tsx). Two checks, so a new calculator cannot skip it:
 *   1. no source file builds its own year table;
 *   2. every calculator with its own result view shows a year row that opens into at most 12 real months.
 * A calculator may skip the table only when it is listed in NOT_TIME_BASED with the reason (mirrored in docs/roadmap/tracker.json "yearTableNotNeeded").
 */
const NOT_TIME_BASED: Record<string, string> = {
  salary: "One tax year, no raise or bonus assumed: the answer is a single in-hand figure with no series over time, so a year table would repeat one number.",
};
const ALLOWED_FILES = new Set(["src/components/YearMonthTable.tsx", "src/lib/year-month-table.ts"]);

function sourceFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return sourceFiles(path);
    return /\.(ts|tsx)$/.test(name) && !/\.test\.tsx?$/.test(name) ? [path] : [];
  });
}

describe("one shared year-by-month table", () => {
  it("no source file builds its own year table", () => {
    const offenders = sourceFiles("src").filter((file) => !ALLOWED_FILES.has(file) && /\bbyYear\b|aria-label=\{`[^`]*[Mm]onths of|className="(?:rv|apt)-year"/.test(readFileSync(file, "utf8")));
    expect(offenders).toEqual([]);
  });

  const globals = toGlobals({ ...defaultAssumptions(new Date("2027-01-01T00:00:00Z")), startDate: "2027-01-01" });
  for (const calc of listCalculators()) {
    const id = calc.manifest.id;
    if (id in NOT_TIME_BASED) continue;
    it(`${id}: default view has a year row that opens into at most 12 months`, () => {
      const View = getCalculatorView(id);
      expect(View, `${id} has no result view: add a view.tsx that shows the year-by-month table (or list it in NOT_TIME_BASED with the reason)`).toBeDefined();
      if (!View) return;
      const inputs = defaultsFor(calc.schema);
      const { container } = render(<View instanceName={id} inputs={inputs} globals={globals} result={calc.compute(inputs, globals)} peers={[]} showTax={false} whatIf={() => []} />);
      const yearRows = container.querySelectorAll("tr.rv-year");
      expect(yearRows.length, "no year row: use YearMonthTable").toBeGreaterThan(0);
      const first = yearRows[0] as HTMLElement;
      fireEvent.click(within(first).getByRole("button"));
      let months = 0;
      for (let row = first.nextElementSibling; row?.classList.contains("rv-month"); row = row.nextElementSibling) months += 1;
      expect(months).toBeGreaterThan(0);
      expect(months).toBeLessThanOrEqual(12);
    });
  }
});
