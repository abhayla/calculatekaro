import { buildStandardResult, cashflowAt, monthlyRateFromAnnualPct, timelinePoint } from "../core/cashflow-math";
import { buildFundedResult } from "../core/funded-account";
import { inr, inrWords } from "../../lib/format";
import { defineCalculator } from "../core/schema-validation";
import { EQUITY_EXEMPT, EQUITY_LTCG_PCT } from "../core/tax-constants";
import type { Cashflow, GlobalAssumptions, InputSchema, InputValues, StandardResult, TimelinePoint } from "../core/types";

const schema: InputSchema = [
  { key: "monthlyAmount", label: "Monthly SIP", type: "amount", unit: "INR", default: 25_000, min: 0, max: 100_000_000, help: "Invested at the start of every month." },
  { key: "lumpSum", label: "Lump sum at start", type: "amount", unit: "INR", default: 0, min: 0, max: 1_000_000_000, help: "Optional one-time investment on the start date." },
  { key: "returnPct", label: "Expected return", type: "percent", unit: "% p.a.", default: 12, min: -50, max: 50, help: "Effective annual return of the fund; markets are not guaranteed." },
  { key: "stepUpPct", label: "Annual step-up", type: "percent", unit: "%", default: 0, min: 0, max: 50, advanced: true, help: "SIP amount increases by this % every 12 months." },
  { key: "sipYears", label: "SIP duration", type: "duration", unit: "years", default: 10, min: 0, max: 40, help: "SIPs stop after this; the corpus keeps growing until the end of Years to look ahead." },
  {
    key: "fundType", label: "Fund type", type: "select", default: "equity",
    options: [{ value: "equity", label: "Equity fund (LTCG 12.5%)" }, { value: "debt", label: "Debt fund (slab-taxed)" }],
    help: "Decides exit-tax treatment and risk level.",
  },
  {
    key: "funding", label: "Funded from another card", type: "series", accepts: ["monthlyNet"],
    replaces: ["monthlyAmount", "lumpSum", "stepUpPct", "sipYears"],
    help: "Link to another card's monthly net cashflow: months it pays out are invested here, months it receives are redeemed.",
  },
];

interface SipPlan {
  cashflows: Cashflow[];
  afterTaxCashflows: Cashflow[];
  timeline: TimelinePoint[];
  invested: number;
  grossCorpus: number;
  exitTax: number;
  exemptionUsed: number;
  warnings: string[];
}

function exitTaxFor(fundType: string, gain: number, slabPct: number): { tax: number; exemptionUsed: number } {
  if (gain <= 0) return { tax: 0, exemptionUsed: 0 };
  if (fundType === "equity") {
    const exemptionUsed = Math.min(gain, EQUITY_EXEMPT);
    return { tax: (gain - exemptionUsed) * (EQUITY_LTCG_PCT / 100), exemptionUsed };
  }
  return { tax: gain * (slabPct / 100), exemptionUsed: 0 };
}

function planSip(inputs: InputValues, globals: GlobalAssumptions): SipPlan {
  const horizon = globals.horizonMonths;
  const requestedMonths = Math.round((inputs.sipYears as number) * 12);
  const sipMonths = Math.min(requestedMonths, horizon);
  const warnings: string[] = [];
  if (requestedMonths > horizon) {
    warnings.push(`SIP duration (${requestedMonths} months) exceeds the horizon (${horizon} months); contributions stop at the horizon.`);
  }
  const monthlyRate = monthlyRateFromAnnualPct(inputs.returnPct as number);
  const stepUp = 1 + (inputs.stepUpPct as number) / 100;
  const lumpSum = inputs.lumpSum as number;

  const cashflows: Cashflow[] = [];
  const timeline: TimelinePoint[] = [];
  let value = 0;
  let invested = 0;
  for (let m = 0; m <= horizon; m++) {
    if (m > 0) value *= 1 + monthlyRate;
    let contribution = m < sipMonths ? (inputs.monthlyAmount as number) * Math.pow(stepUp, Math.floor(m / 12)) : 0;
    if (m === 0) contribution += lumpSum;
    if (contribution > 0) {
      value += contribution;
      invested += contribution;
      cashflows.push(cashflowAt(globals, m, -contribution, m === 0 && lumpSum > 0 ? "Lump sum + first SIP" : "SIP instalment"));
    }
    timeline.push(timelinePoint(globals, m, value));
  }

  const { tax, exemptionUsed } = exitTaxFor(inputs.fundType as string, value - invested, globals.taxSlabPct);
  const afterTaxCashflows = cashflows.map((c) => ({ ...c }));
  cashflows.push(cashflowAt(globals, horizon, value, "Redemption proceeds", "exit"));
  afterTaxCashflows.push(cashflowAt(globals, horizon, value - tax, "Redemption proceeds (after tax)", "exit"));
  return { cashflows, afterTaxCashflows, timeline, invested, grossCorpus: value, exitTax: tax, exemptionUsed, warnings };
}

function computeFunded(funding: number[], inputs: InputValues, globals: GlobalAssumptions): StandardResult {
  const fundType = inputs.fundType as string;
  return buildFundedResult({
    calculatorId: "sip",
    globals,
    funding,
    openingLump: 0,
    monthlyRate: monthlyRateFromAnnualPct(inputs.returnPct as number),
    liquidityDays: 3,
    risk: fundType === "equity" ? "high" : "low",
    taxOnGain: (gain) => exitTaxFor(fundType, gain, globals.taxSlabPct).tax,
    warnings: ["Funded mode: the monthly SIP, lump sum, step-up and SIP duration are ignored; the linked card sets every contribution."],
    breakdown: [],
  });
}

function compute(inputs: InputValues, globals: GlobalAssumptions): StandardResult {
  if (Array.isArray(inputs.funding)) return computeFunded(inputs.funding as number[], inputs, globals);
  const plan = planSip(inputs, globals);
  const isEquity = inputs.fundType === "equity";
  return buildStandardResult({
    calculatorId: "sip",
    globals,
    cashflows: plan.cashflows,
    afterTaxCashflows: plan.afterTaxCashflows,
    timeline: plan.timeline,
    liquidityDays: 3,
    risk: isEquity ? "high" : "low",
    warnings: plan.warnings,
    breakdown: [
      { key: "invested", label: "Total contributions", value: plan.invested, format: "inr" },
      { key: "grossGain", label: "Market gain (pre-tax)", value: plan.grossCorpus - plan.invested, format: "inr" },
      { key: "exitTax", label: "Exit tax on redemption", value: plan.exitTax, format: "inr", note: isEquity ? `LTCG ${EQUITY_LTCG_PCT}% above the ₹${EQUITY_EXEMPT.toLocaleString("en-IN")} exemption.` : `Gain taxed at the ${globals.taxSlabPct}% slab.` },
      { key: "exemptionUsed", label: "LTCG exemption used", value: plan.exemptionUsed, format: "inr" },
    ],
  });
}

export default defineCalculator({
  manifest: { id: "sip", name: "Mutual Fund SIP", category: "Investing", version: "1.0.0", icon: "📈", barWords: "you have", securitiesExposure: true, blurb: "How much can a monthly SIP grow to?" },
  schema,
  compute,
  shareAnswer: (inputs, result) => ({
    question: `${inr(inputs.monthlyAmount as number)} a month for ${inputs.sipYears} years at ${inputs.returnPct}%`,
    answer: inrWords(result.summary.finalValue),
    note: `you put in ${inrWords(result.summary.totalInvested)} · before tax`,
  }),
});
