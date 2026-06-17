/**
 * Derives all chart SVG geometry from engine `ScenarioSet` values.
 * No geometry is hardcoded — donut arcs, bar heights and stack segments are all
 * computed here so the three inline-SVG charts stay data-driven.
 */
import type { DepreciationYear, ScenarioSet } from "./car-finance";

export type ScenarioKey = "personCash" | "personLoan" | "companyCash" | "companyLoan";

export const SCENARIO_ORDER: ScenarioKey[] = [
  "personCash",
  "personLoan",
  "companyCash",
  "companyLoan",
];

export interface ScenarioMeta {
  key: ScenarioKey;
  group: "PERSON" | "COMPANY";
  financing: "cash" | "loan";
  label: string;
  cssClass: "s-pc" | "s-pl" | "s-cc" | "s-cl";
  color: string;
}

export const SCENARIO_META: Record<ScenarioKey, ScenarioMeta> = {
  personCash: { key: "personCash", group: "PERSON", financing: "cash", label: "Person · Cash", cssClass: "s-pc", color: "#fda4b0" },
  personLoan: { key: "personLoan", group: "PERSON", financing: "loan", label: "Person · Loan", cssClass: "s-pl", color: "#f6c267" },
  companyCash: { key: "companyCash", group: "COMPANY", financing: "cash", label: "Company · Cash", cssClass: "s-cc", color: "#8fd4f5" },
  companyLoan: { key: "companyLoan", group: "COMPANY", financing: "loan", label: "Company · Loan", cssClass: "s-cl", color: "#54c79f" },
};

/** Index of the winning (lowest net effective cost) scenario. */
export function winnerKey(set: ScenarioSet): ScenarioKey {
  let best: ScenarioKey = "personCash";
  for (const k of SCENARIO_ORDER) {
    if (set[k].netEffectiveCost < set[best].netEffectiveCost) best = k;
  }
  return best;
}

export interface DonutSegment {
  label: string;
  value: number;
  pct: number;
  color: string;
  dashArray: string;
  dashOffset: number;
}

export interface DonutData {
  segments: DonutSegment[];
  taxShield: number;
  netCost: number;
}

const DONUT_COLORS = {
  downPayment: "#8fd4f5",
  principal: "#9d9bef",
  interest: "#fda4b0",
  opportunity: "#f6c267",
};

/**
 * Donut for the winner: arcs for down payment, principal, interest, opportunity.
 * Stroke-dasharray geometry uses the r=15.915 circle (circumference = 100),
 * so a segment's length in user units equals its percentage. Offsets accumulate
 * with the comboB convention (first arc starts at offset 25 = 12 o'clock).
 */
export function deriveDonut(set: ScenarioSet, key: ScenarioKey, principal: number): DonutData {
  const s = set[key];
  const parts = [
    { label: "Down payment", value: s.downPayment, color: DONUT_COLORS.downPayment },
    { label: "Loan principal", value: principal, color: DONUT_COLORS.principal },
    { label: "Interest paid", value: s.totalInterest, color: DONUT_COLORS.interest },
    { label: "Opportunity cost", value: s.opportunityCost, color: DONUT_COLORS.opportunity },
  ].filter((p) => p.value > 0);

  const total = parts.reduce((sum, p) => sum + p.value, 0) || 1;

  let cursor = 0;
  const segments: DonutSegment[] = parts.map((p) => {
    const pct = (p.value / total) * 100;
    const dashArray = `${round2(pct)} ${round2(100 - pct)}`;
    const dashOffset = round2((100 - cursor + 25) % 100);
    cursor += pct;
    return { label: p.label, value: p.value, pct, color: p.color, dashArray, dashOffset };
  });

  return {
    segments,
    taxShield: s.depreciationTaxSaved + s.interestTaxSaved,
    netCost: s.netEffectiveCost,
  };
}

export interface GroupedBar {
  meta: ScenarioMeta;
  netCost: number;
  x: number;
  y: number;
  width: number;
  height: number;
  isWinner: boolean;
}

export interface GroupedBarChart {
  axisMaxLakh: number;
  gridLines: { y: number; label: string }[];
  bars: GroupedBar[];
  plotTop: number;
  plotBottom: number;
}

/**
 * Grouped bars: Person (cash, loan) then Company (cash, loan). Heights scale to a
 * "nice" axis max (next multiple of 6L above the largest net cost).
 */
export function deriveGroupedBars(set: ScenarioSet): GroupedBarChart {
  const plotTop = 30;
  const plotBottom = 200;
  const plotH = plotBottom - plotTop;

  const maxCost = Math.max(...SCENARIO_ORDER.map((k) => set[k].netEffectiveCost));
  const axisMaxLakh = niceAxisMaxLakh(maxCost);
  const axisMax = axisMaxLakh * 100_000;
  const win = winnerKey(set);

  const xs: Record<ScenarioKey, number> = {
    personCash: 96,
    personLoan: 150,
    companyCash: 318,
    companyLoan: 372,
  };
  const width = 46;

  const bars: GroupedBar[] = SCENARIO_ORDER.map((k) => {
    const netCost = set[k].netEffectiveCost;
    const height = (netCost / axisMax) * plotH;
    return {
      meta: SCENARIO_META[k],
      netCost,
      x: xs[k],
      y: plotBottom - height,
      width,
      height,
      isWinner: k === win,
    };
  });

  const steps = 4;
  const gridLines = Array.from({ length: steps + 1 }, (_, i) => {
    const frac = i / steps;
    return {
      y: round2(plotBottom - frac * plotH),
      label: i === 0 ? "0" : `${round0((axisMaxLakh * frac))}L`,
    };
  });

  return { axisMaxLakh, gridLines, bars, plotTop, plotBottom };
}

export interface StackSegment {
  label: "downPrincipal" | "interest" | "opportunity";
  y: number;
  height: number;
  value: number;
}

export interface StackedBar {
  meta: ScenarioMeta;
  x: number;
  width: number;
  segments: StackSegment[];
  taxShield: number;
  taxNotch: { y: number; height: number } | null;
  netLineY: number;
  grossTop: number;
  netCost: number;
  isWinner: boolean;
}

export interface StackedBarChart {
  axisMaxLakh: number;
  gridLines: { y: number; label: string }[];
  bars: StackedBar[];
  plotTop: number;
  plotBottom: number;
}

/**
 * Stacked bars showing how each scenario's gross cost stacks
 * (down payment + principal at bottom, then interest, then opportunity at top),
 * with the tax shield carved off the top as a hatched notch; a dashed line marks
 * the resulting net effective cost.
 */
export function deriveStacks(set: ScenarioSet, principals: Record<ScenarioKey, number>): StackedBarChart {
  const plotTop = 30;
  const plotBottom = 330;
  const plotH = plotBottom - plotTop;

  // Gross = downPayment + principal + interest + opportunity (before tax shield).
  const grossOf = (k: ScenarioKey) => {
    const s = set[k];
    return s.downPayment + principals[k] + s.totalInterest + s.opportunityCost;
  };
  const maxGross = Math.max(...SCENARIO_ORDER.map(grossOf));
  const axisMaxLakh = niceAxisMaxLakh(maxGross);
  const axisMax = axisMaxLakh * 100_000;
  const win = winnerKey(set);

  const xs: Record<ScenarioKey, number> = {
    personCash: 104,
    personLoan: 264,
    companyCash: 424,
    companyLoan: 584,
  };
  const width = 96;
  const yOf = (value: number) => plotBottom - (value / axisMax) * plotH;
  const hOf = (value: number) => (value / axisMax) * plotH;

  const bars: StackedBar[] = SCENARIO_ORDER.map((k) => {
    const s = set[k];
    const base = s.downPayment + principals[k];
    const interest = s.totalInterest;
    const opp = s.opportunityCost;
    const gross = base + interest + opp;
    const tax = s.depreciationTaxSaved + s.interestTaxSaved;
    const net = s.netEffectiveCost;

    // bottom-up: base, then interest, then opportunity
    const segments: StackSegment[] = [];
    let acc = 0;
    segments.push({ label: "downPrincipal", value: base, y: yOf(base), height: hOf(base) });
    acc = base;
    if (interest > 0) {
      segments.push({ label: "interest", value: interest, y: yOf(acc + interest), height: hOf(interest) });
      acc += interest;
    }
    if (opp > 0) {
      segments.push({ label: "opportunity", value: opp, y: yOf(acc + opp), height: hOf(opp) });
      acc += opp;
    }

    const taxNotch = tax > 0 ? { y: yOf(gross), height: hOf(tax) } : null;

    return {
      meta: SCENARIO_META[k],
      x: xs[k],
      width,
      segments,
      taxShield: tax,
      taxNotch,
      netLineY: round2(yOf(net)),
      grossTop: round2(yOf(gross)),
      netCost: net,
      isWinner: k === win,
    };
  });

  const steps = 4;
  const gridLines = Array.from({ length: steps + 1 }, (_, i) => {
    const frac = 1 - i / steps;
    return {
      y: round2(plotTop + (i / steps) * plotH),
      label: i === 0 ? `₹${round0(axisMaxLakh)}L` : i === steps ? "₹0" : `₹${round0(axisMaxLakh * frac)}L`,
    };
  });

  return { axisMaxLakh, gridLines, bars, plotTop, plotBottom };
}

export interface DepreciationPoint {
  row: DepreciationYear;
  x: number;
  /** Y of the closing book value on the left (value) axis. */
  valueY: number;
  /** Y of the cumulative company benefit on the right (benefit) axis. */
  cumulativeY: number;
  /** Bar geometry for that year's company tax saved (right axis). */
  bar: { x: number; y: number; width: number; height: number };
}

export interface DepreciationChartData {
  points: DepreciationPoint[];
  valueAreaPath: string;
  valueLinePath: string;
  cumulativeLinePath: string;
  valueGridLines: { y: number; label: string }[];
  benefitMaxLabel: string;
  plotTop: number;
  plotBottom: number;
  plotLeft: number;
  plotRight: number;
}

/**
 * Geometry for the "Car value over time" chart from the engine's depreciation
 * schedule. Two independent axes: the LEFT axis scales the car's closing book
 * value (the declining asset), the RIGHT axis scales the COMPANY's cumulative
 * depreciation tax benefit (rising). Both are derived from the same rows so the
 * chart recomputes live with the inputs. An individual monetizes none of the
 * benefit series — it is shown purely to contrast with the company.
 */
export function deriveDepreciationChart(rows: DepreciationYear[]): DepreciationChartData {
  const plotTop = 26;
  const plotBottom = 210;
  const plotLeft = 60;
  const plotRight = 700;
  const plotH = plotBottom - plotTop;
  const plotW = plotRight - plotLeft;

  const n = rows.length;
  const valueMax = niceAxisMaxLakh(rows[0]?.openingValue ?? 0) * 100_000;
  const benefitMaxRaw = rows[n - 1]?.cumulativeCompanyTaxSaved ?? 0;
  const benefitMax = benefitMaxRaw > 0 ? benefitMaxRaw : 1;

  const xOf = (i: number) => (n <= 1 ? plotLeft + plotW / 2 : plotLeft + (i / (n - 1)) * plotW);
  const valueYOf = (v: number) => round2(plotBottom - (v / valueMax) * plotH);
  const benefitYOf = (v: number) => round2(plotBottom - (v / benefitMax) * plotH);

  const barWidth = Math.min(34, (plotW / Math.max(1, n)) * 0.4);

  const points: DepreciationPoint[] = rows.map((row, i) => {
    const x = round2(xOf(i));
    const cumY = benefitYOf(row.cumulativeCompanyTaxSaved);
    const barH = round2((row.companyTaxSaved / benefitMax) * plotH);
    return {
      row,
      x,
      valueY: valueYOf(row.closingValue),
      cumulativeY: cumY,
      bar: { x: round2(x - barWidth / 2), y: round2(plotBottom - barH), width: round2(barWidth), height: barH },
    };
  });

  const valueLinePath = points.map((p, i) => `${i === 0 ? "M" : "L"}${p.x} ${p.valueY}`).join(" ");
  const valueAreaPath =
    points.length > 0
      ? `${valueLinePath} L${points[points.length - 1].x} ${plotBottom} L${points[0].x} ${plotBottom} Z`
      : "";
  const cumulativeLinePath = points.map((p, i) => `${i === 0 ? "M" : "L"}${p.x} ${p.cumulativeY}`).join(" ");

  const steps = 4;
  const valueMaxLakh = valueMax / 100_000;
  const valueGridLines = Array.from({ length: steps + 1 }, (_, i) => {
    const frac = 1 - i / steps;
    return { y: round2(plotTop + (i / steps) * plotH), label: `₹${round0(valueMaxLakh * frac)}L` };
  });

  return {
    points,
    valueAreaPath,
    valueLinePath,
    cumulativeLinePath,
    valueGridLines,
    benefitMaxLabel: `₹${round0(benefitMax / 100_000)}L`,
    plotTop,
    plotBottom,
    plotLeft,
    plotRight,
  };
}

/** Next multiple of 6 lakh above the value (gives 24L for the default data). */
function niceAxisMaxLakh(valueRupees: number): number {
  const lakhs = valueRupees / 100_000;
  return Math.max(6, Math.ceil(lakhs / 6) * 6);
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}
function round0(n: number): number {
  return Math.round(n);
}
