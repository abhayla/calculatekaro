import { settledFlows } from "./cashflow-math";
import type { Cashflow, RiskLevel, StandardResult, SummaryMetrics, TimelinePoint } from "./types";

export interface ComparisonEntry {
  instanceId: string;
  name: string;
  result: StandardResult;
}

export type MetricFormat = "inr" | "percent" | "days" | "risk";

export type MetricKey = keyof SummaryMetrics | "afterTaxGain" | "afterTaxXirrPct";

export interface MetricSpec {
  key: MetricKey;
  label: string;
  format: MetricFormat;
  /** Which direction wins. "none" = shown but never highlighted (not a quality measure). */
  better: "higher" | "lower" | "none";
}

/** The generic metric set — identical for every calculator mix. */
export const COMPARISON_METRICS: MetricSpec[] = [
  { key: "totalInvested", label: "Total invested", format: "inr", better: "none" },
  { key: "finalValue", label: "Value at horizon", format: "inr", better: "higher" },
  { key: "moneyReceived", label: "Money received", format: "inr", better: "higher" },
  { key: "totalGain", label: "Net gain", format: "inr", better: "higher" },
  { key: "xirrPct", label: "XIRR", format: "percent", better: "higher" },
  { key: "realValue", label: "Real value (today's ₹)", format: "inr", better: "higher" },
  { key: "liquidityDays", label: "Liquidity (days to cash)", format: "days", better: "lower" },
  { key: "risk", label: "Risk", format: "risk", better: "lower" },
];

/** Extra rows shown only when the user switches "Show tax impact" on. Every StandardResult carries `afterTax`. */
export const TAX_IMPACT_METRICS: MetricSpec[] = [
  { key: "afterTaxGain", label: "Net gain after tax (estimate)", format: "inr", better: "higher" },
  { key: "afterTaxXirrPct", label: "XIRR after tax (estimate)", format: "percent", better: "higher" },
];

const RISK_RANK: Record<RiskLevel, number> = { low: 0, medium: 1, high: 2 };

export interface MetricRow {
  metric: MetricSpec;
  values: { instanceId: string; value: number | RiskLevel; notApplicable?: boolean }[];
  /** Instances sharing the best value; empty when nothing is highlighted (better:"none" or all tied). */
  winnerIds: string[];
}

export interface Comparison {
  metrics: MetricRow[];
  timelines: { instanceId: string; name: string; points: TimelinePoint[] }[];
  cashflowRows: { month: number; date: string; amounts: Record<string, number> }[];
}

function metricValue(result: StandardResult, key: MetricKey): number | RiskLevel {
  if (key === "afterTaxGain") return result.afterTax.summary.totalGain;
  if (key === "afterTaxXirrPct") return result.afterTax.summary.xirrPct;
  return result.summary[key] as number | RiskLevel;
}

const RETURN_RATE_KEYS: MetricKey[] = ["xirrPct", "afterTaxXirrPct"];

/** Days to cash only exist when something comes back to cash out: prepaid loan money cannot be taken back, so such a card has none. A rate of return only exists when money goes out AND comes back; otherwise "0.00%" would be a lie. An exit of exactly 0 is money that came back as nothing: a total loss, -100%. */
function isNotApplicable(result: StandardResult, key: MetricKey): boolean {
  if (key === "liquidityDays") return !result.cashflows.some((c) => c.amount > 0);
  if (!RETURN_RATE_KEYS.includes(key)) return false;
  const flows = settledFlows(result.cashflows);
  const hasOutflow = flows.some((c) => c.amount < 0);
  const hasInflow = flows.some((c) => c.amount > 0 || (c.kind === "exit" && c.amount === 0));
  return !(hasOutflow && hasInflow);
}

function comparable(value: number | RiskLevel): number {
  return typeof value === "number" ? value : RISK_RANK[value];
}

function winners(spec: MetricSpec, values: MetricRow["values"]): string[] {
  if (spec.better === "none") return [];
  values = values.filter((v) => !v.notApplicable);
  if (values.length < 2) return [];
  const nums = values.map((v) => comparable(v.value));
  const best = spec.better === "higher" ? Math.max(...nums) : Math.min(...nums);
  const tied = values.filter((_, i) => nums[i] === best);
  return tied.length === values.length ? [] : tied.map((v) => v.instanceId);
}

function mergeCashflows(entries: ComparisonEntry[]): Comparison["cashflowRows"] {
  const byMonth = new Map<number, { date: string; amounts: Record<string, number> }>();
  for (const e of entries) {
    e.result.cashflows.forEach((c: Cashflow) => {
      const row = byMonth.get(c.month) ?? { date: c.date, amounts: {} };
      row.amounts[e.instanceId] = (row.amounts[e.instanceId] ?? 0) + c.amount;
      byMonth.set(c.month, row);
    });
  }
  return [...byMonth.entries()]
    .sort(([a], [b]) => a - b)
    .map(([month, row]) => ({ month, date: row.date, amounts: row.amounts }));
}

/**
 * Generic comparison of 2..5 StandardResults. Knows nothing about any specific
 * calculator — it reads only the contract. Throws if results are not aligned.
 */
export function compareResults(entries: ComparisonEntry[], options: { taxImpact?: boolean } = {}): Comparison {
  if (entries.length === 0) throw new Error("[comparison.compareResults] no results to compare");
  const { startDate, horizonMonths } = entries[0].result;
  for (const e of entries) {
    if (e.result.startDate !== startDate || e.result.horizonMonths !== horizonMonths) {
      throw new Error(
        `[comparison.compareResults] "${e.name}" is not aligned to the shared start date/horizon (${startDate}, ${horizonMonths}m)`,
      );
    }
  }
  const specs = options.taxImpact ? [...COMPARISON_METRICS, ...TAX_IMPACT_METRICS] : COMPARISON_METRICS;
  const metrics = specs.map((metric): MetricRow => {
    const values = entries.map((e) => ({
      instanceId: e.instanceId,
      value: metricValue(e.result, metric.key),
      ...(isNotApplicable(e.result, metric.key) ? { notApplicable: true } : {}),
    }));
    return { metric, values, winnerIds: winners(metric, values) };
  });
  return {
    metrics,
    timelines: entries.map((e) => ({ instanceId: e.instanceId, name: e.name, points: e.result.timeline })),
    cashflowRows: mergeCashflows(entries),
  };
}
