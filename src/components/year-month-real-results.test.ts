import { describe, expect, it } from "vitest";
import { defaultsFor } from "../calculators/core/schema-validation";
import { listCalculators } from "../calculators/core/registry";
import { defaultAssumptions, toGlobals } from "../calculators/core/workspace";
import { groupByYear, monthsFromResult, resultColumns } from "../lib/year-month-table";

/** Substance check on the REAL calculators: the table must account for every rupee in the standard result, from any start month. */
describe("year-by-month table against real results", () => {
  const ids = ["car", "cash-loan", "credit-card", "rent-vs-buy", "sip", "fd"];
  for (const calc of listCalculators().filter((c) => ids.includes(c.manifest.id))) {
    for (const startDate of ["2027-01-01", "2027-07-15"]) {
      it(`${calc.manifest.id} from ${startDate}: year totals equal the cashflows and the last value equals the timeline`, () => {
        const globals = toGlobals({ ...defaultAssumptions(new Date("2027-01-01T00:00:00Z")), startDate });
        const result = calc.compute(defaultsFor(calc.schema), globals);
        const groups = groupByYear(monthsFromResult(result), resultColumns());
        const paid = result.cashflows.filter((c) => c.amount < 0).reduce((sum, c) => sum - c.amount, 0);
        const received = result.cashflows.filter((c) => c.amount > 0).reduce((sum, c) => sum + c.amount, 0);
        expect(groups.reduce((sum, g) => sum + (g.values.out ?? 0), 0)).toBeCloseTo(paid, 4);
        expect(groups.reduce((sum, g) => sum + (g.values.in ?? 0), 0)).toBeCloseTo(received, 4);
        expect(groups[groups.length - 1].values.value).toBeCloseTo(result.timeline[result.timeline.length - 1].value, 4);
        for (const g of groups) expect(g.months.length).toBeLessThanOrEqual(12);
      });
    }
  }
});
