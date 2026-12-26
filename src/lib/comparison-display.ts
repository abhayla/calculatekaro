/**
 * What the Comparison table SHOWS, decided from the full contract result (which stays complete in code).
 * Generic for any mix of calculators: it reads only StandardResults and the metric rows, never a calculator id.
 * Rules, for the plain reader:
 *  - a row is hidden when it means nothing for any card (n/a on every card, or a money row that is exactly 0 on every card; a zero gain or a 0.00% rate is a real answer and stays);
 *  - when a loan is still owed at the horizon, "gain" rows are hidden (ordinary loan payments are not a loss to read
 *    against the other card) and two rows are relabelled in plain words; one sentence says who ends ahead and by how much;
 *  - one line says whether the figures are before or after tax.
 */
import { owedAtHorizon } from "../calculators/core/cashflow-math";
import type { Comparison, ComparisonEntry, MetricKey, MetricRow } from "../calculators/core/comparison";
import { inr } from "./format";

export interface DisplayRow extends MetricRow {
  label: string;
}

export interface DisplayTable {
  rows: DisplayRow[];
  /** One sentence naming who ends ahead and by how much; only when a loan is still owed. */
  lead?: string;
  taxNote: string;
}

const LABELS_WHEN_OWED: Partial<Record<MetricKey, string>> = {
  totalInvested: "Paid out over the period",
  finalValue: "Savings minus loan still owed at the end",
};
const HIDDEN_WHEN_OWED: MetricKey[] = ["totalGain", "afterTaxGain"];
/** Money rows that are exactly 0 on every card say nothing. A zero gain or a 0.00% return is a real answer (money in, same money back), so those always show. */
const EMPTY_WHEN_ZERO = new Set<MetricKey>(["totalInvested", "finalValue", "moneyReceived", "realValue"]);

const BEFORE_TAX_NOTE = "All figures are before tax. Switch on “Show tax impact” above for an after-tax estimate.";
const AFTER_TAX_NOTE = "Rows marked after tax include tax at your slab, new regime; every other row is before tax.";

function meansNothing(row: MetricRow): boolean {
  if (row.values.every((v) => v.notApplicable)) return true;
  return EMPTY_WHEN_ZERO.has(row.metric.key) && row.values.every((v) => v.notApplicable || v.value === 0);
}

function leadSentence(row: MetricRow | undefined, names: Record<string, string>): string | undefined {
  if (!row || row.winnerIds.length !== 1) return undefined;
  const [winnerId] = row.winnerIds;
  const numeric = row.values.filter((v) => typeof v.value === "number") as { instanceId: string; value: number }[];
  const others = numeric.filter((v) => v.instanceId !== winnerId).sort((a, b) => b.value - a.value);
  const best = numeric.find((v) => v.instanceId === winnerId);
  if (!best || others.length === 0) return undefined;
  const next = others[0];
  const word = numeric.length > 2 ? "the next best" : names[next.instanceId];
  return `${names[winnerId]} ends ${inr(best.value - next.value)} ahead of ${word}, before tax.`;
}

export function displayComparison(comparison: Comparison, entries: ComparisonEntry[], options: { taxImpact: boolean }): DisplayTable {
  const owed = entries.some((e) => owedAtHorizon(e.result.cashflows) > 0);
  const names = Object.fromEntries(entries.map((e) => [e.instanceId, e.name]));
  const rows = comparison.metrics
    .filter((row) => !(owed && HIDDEN_WHEN_OWED.includes(row.metric.key)) && !meansNothing(row))
    .map((row): DisplayRow => ({ ...row, label: (owed && LABELS_WHEN_OWED[row.metric.key]) || row.metric.label }));
  const finalValue = comparison.metrics.find((row) => row.metric.key === "finalValue");
  return { rows, ...(owed ? { lead: leadSentence(finalValue, names) } : {}), taxNote: options.taxImpact ? AFTER_TAX_NOTE : BEFORE_TAX_NOTE };
}
