import type { StandardResult } from "./types";

const RISKS = ["low", "medium", "high"];

/**
 * Returns every way `result` violates the StandardResult contract (empty = valid).
 * Used by the contract test that runs against EVERY registered calculator, and
 * by the Workspace as a runtime guard before a result reaches the comparison engine.
 */
export function standardResultViolations(result: StandardResult): string[] {
  const problems: string[] = [];
  const finite = (n: unknown): boolean => typeof n === "number" && Number.isFinite(n);

  if (result.cashflows.length === 0) problems.push("cashflows is empty");
  if (result.timeline.length !== result.horizonMonths + 1) {
    problems.push(`timeline has ${result.timeline.length} points, expected ${result.horizonMonths + 1}`);
  }
  result.timeline.forEach((p, i) => {
    if (p.month !== i) problems.push(`timeline[${i}].month is ${p.month}`);
    if (!finite(p.value)) problems.push(`timeline[${i}].value is not finite`);
  });
  result.cashflows.forEach((c, i) => {
    if (!finite(c.amount)) problems.push(`cashflows[${i}].amount is not finite`);
    if (c.month < 0 || c.month > result.horizonMonths) problems.push(`cashflows[${i}] is outside the horizon`);
  });
  const taxed = result.afterTax;
  if (!taxed || !Array.isArray(taxed.cashflows)) problems.push("afterTax layer is missing");
  else {
    taxed.cashflows.forEach((c, i) => {
      if (!finite(c.amount)) problems.push(`afterTax.cashflows[${i}].amount is not finite`);
      if (c.month < 0 || c.month > result.horizonMonths) problems.push(`afterTax.cashflows[${i}] is outside the horizon`);
    });
    for (const [k, v] of Object.entries(taxed.summary)) if (!finite(v)) problems.push(`afterTax.summary.${k} is not finite`);
    // Tax only reduces an investment's gain; a cost/liability (pre-tax gain <= 0) may legitimately gain tax benefits.
    if (result.summary.totalGain > 0 && taxed.summary.totalGain > result.summary.totalGain + 1) problems.push("afterTax gain exceeds the pre-tax gain");
  }
  if (result.breakdown.length === 0) problems.push("breakdown is empty (a single number is not a result)");
  for (const [k, v] of Object.entries(result.summary)) {
    if (k === "risk") {
      if (!RISKS.includes(v as string)) problems.push(`summary.risk "${v}" invalid`);
    } else if (!finite(v)) problems.push(`summary.${k} is not finite`);
  }
  return problems;
}
