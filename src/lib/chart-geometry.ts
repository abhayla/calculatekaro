/**
 * Derives all chart SVG geometry from engine `ScenarioSet` values.
 * No geometry is hardcoded — donut arcs, bar heights and stack segments are all
 * computed here so the three inline-SVG charts stay data-driven.
 */
import type { ScenarioSet } from "./car-finance";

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
  personCash: { key: "personCash", group: "PERSON", financing: "cash", label: "Person · Cash", cssClass: "s-pc", color: "#fb7185" },
  personLoan: { key: "personLoan", group: "PERSON", financing: "loan", label: "Person · Loan", cssClass: "s-pl", color: "#f59e0b" },
  companyCash: { key: "companyCash", group: "COMPANY", financing: "cash", label: "Company · Cash", cssClass: "s-cc", color: "#38bdf8" },
  companyLoan: { key: "companyLoan", group: "COMPANY", financing: "loan", label: "Company · Loan", cssClass: "s-cl", color: "#10b981" },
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
  downPayment: "#38bdf8",
  principal: "#6366f1",
  interest: "#fb7185",
  opportunity: "#f59e0b",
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
