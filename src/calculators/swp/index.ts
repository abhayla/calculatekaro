import { buildStandardResult, addMonthsIso, cashflowAt, monthlyRateFromAnnualPct, timelinePoint } from "../core/cashflow-math";
import { defineCalculator } from "../core/schema-validation";
import { EQUITY_EXEMPT, EQUITY_LONG_TERM_MONTHS, EQUITY_LTCG_PCT, EQUITY_STCG_PCT } from "../core/tax-constants";
import type { Cashflow, GlobalAssumptions, InputSchema, InputValues, StandardResult, TimelinePoint } from "../core/types";

const schema: InputSchema = [
  { key: "investment", label: "Total investment", type: "amount", unit: "INR", default: 5_000_000, min: 0, max: 1_000_000_000, help: "Lump sum invested in the fund on the start date." },
  { key: "monthlyWithdrawal", label: "Monthly withdrawal", type: "amount", unit: "INR", default: 30_000, min: 0, max: 100_000_000, help: "Taken out at the end of every month, starting after the first month." },
  { key: "returnPct", label: "Expected return", type: "percent", unit: "% p.a.", default: 10, min: -50, max: 50, help: "Effective annual return of the fund; markets are not guaranteed." },
  { key: "withdrawalIncreasePct", label: "Yearly increase in withdrawal", type: "percent", unit: "%", default: 0, min: 0, max: 50, advanced: true, help: "The monthly withdrawal rises by this % every 12 months." },
  {
    key: "fundType", label: "Fund type", type: "select", default: "equity",
    options: [{ value: "equity", label: "Equity fund" }, { value: "debt", label: "Debt fund (slab-taxed)" }],
    help: "Decides how the gain inside each withdrawal is taxed.",
  },
];

interface TaxState {
  /** Long-term gain already used against the yearly exemption, keyed by financial-year start (e.g. 2026 = Apr 2026 to Mar 2027). */
  ltcgByFinancialYear: Map<number, number>;
}

function financialYearOf(isoDate: string): number {
  const [year, month] = isoDate.split("-").map(Number);
  return month >= 4 ? year : year - 1;
}

/** Tax (₹) on the gain inside one redemption. Every unit was bought on the start date, so FIFO and average cost agree. */
function taxOnGain(gain: number, month: number, isoDate: string, fundType: string, slabPct: number, state: TaxState): number {
  if (gain <= 0) return 0;
  if (fundType !== "equity") return gain * (slabPct / 100);
  if (month <= EQUITY_LONG_TERM_MONTHS) return gain * (EQUITY_STCG_PCT / 100);
  const fy = financialYearOf(isoDate);
  const used = state.ltcgByFinancialYear.get(fy) ?? 0;
  const exemptLeft = Math.max(0, EQUITY_EXEMPT - used);
  state.ltcgByFinancialYear.set(fy, used + gain);
  return Math.max(0, gain - exemptLeft) * (EQUITY_LTCG_PCT / 100);
}

export interface SwpRun {
  cashflows: Cashflow[];
  afterTaxCashflows: Cashflow[];
  timeline: TimelinePoint[];
  totalWithdrawn: number;
  totalTax: number;
  finalBalance: number;
  /** Month the money ran out (balance reached zero with a withdrawal still to pay), or null. */
  runsOutMonth: number | null;
  unpaid: number;
}

export function runSwp(inputs: InputValues, globals: GlobalAssumptions): SwpRun {
  const horizon = globals.horizonMonths;
  const investment = inputs.investment as number;
  const monthlyRate = monthlyRateFromAnnualPct(inputs.returnPct as number);
  const increase = 1 + (inputs.withdrawalIncreasePct as number) / 100;
  const fundType = inputs.fundType as string;
  const state: TaxState = { ltcgByFinancialYear: new Map() };

  const cashflows: Cashflow[] = [cashflowAt(globals, 0, -investment, "Investment")];
  const afterTaxCashflows: Cashflow[] = [cashflowAt(globals, 0, -investment, "Investment")];
  const timeline: TimelinePoint[] = [timelinePoint(globals, 0, investment)];
  let balance = investment;
  let nav = 1;
  let totalWithdrawn = 0;
  let totalTax = 0;
  let runsOutMonth: number | null = null;
  let unpaid = 0;

  for (let m = 1; m <= horizon; m++) {
    balance *= 1 + monthlyRate;
    nav *= 1 + monthlyRate;
    const wanted = (inputs.monthlyWithdrawal as number) * Math.pow(increase, Math.floor((m - 1) / 12));
    const paid = Math.min(wanted, balance);
    if (wanted > paid) {
      if (runsOutMonth === null) runsOutMonth = m;
      unpaid += wanted - paid;
    }
    if (paid > 0) {
      const date = addMonthsIso(globals.startDate, m);
      const tax = taxOnGain(paid * (1 - 1 / nav), m, date, fundType, globals.taxSlabPct, state);
      balance -= paid;
      totalWithdrawn += paid;
      totalTax += tax;
      cashflows.push(cashflowAt(globals, m, paid, "Monthly withdrawal"));
      afterTaxCashflows.push(cashflowAt(globals, m, paid - tax, "Monthly withdrawal (after tax)"));
    }
    timeline.push(timelinePoint(globals, m, balance));
  }

  if (balance > 0.005) {
    const exitDate = addMonthsIso(globals.startDate, horizon);
    const tax = taxOnGain(balance * (1 - 1 / nav), horizon, exitDate, fundType, globals.taxSlabPct, state);
    totalTax += tax;
    cashflows.push(cashflowAt(globals, horizon, balance, "Remaining balance redeemed", "exit"));
    afterTaxCashflows.push(cashflowAt(globals, horizon, balance - tax, "Remaining balance redeemed (after tax)", "exit"));
  }
  return { cashflows, afterTaxCashflows, timeline, totalWithdrawn, totalTax, finalBalance: balance, runsOutMonth, unpaid };
}

function lastsText(months: number): string {
  const years = Math.floor(months / 12);
  const rest = months % 12;
  return [years ? `${years} yr` : "", rest ? `${rest} mo` : ""].filter(Boolean).join(" ") || "0 mo";
}

function compute(inputs: InputValues, globals: GlobalAssumptions): StandardResult {
  const run = runSwp(inputs, globals);
  const warnings: string[] = [];
  if (run.runsOutMonth !== null) {
    warnings.push(`The money runs out in month ${run.runsOutMonth} (${lastsText(run.runsOutMonth)}). Withdrawals after that are not paid; ₹${Math.round(run.unpaid).toLocaleString("en-IN")} of the planned withdrawals goes unpaid.`);
  }
  const equity = inputs.fundType === "equity";
  return buildStandardResult({
    calculatorId: "swp",
    globals,
    cashflows: run.cashflows,
    afterTaxCashflows: run.afterTaxCashflows,
    timeline: run.timeline,
    liquidityDays: 3,
    risk: equity ? "high" : "low",
    warnings,
    breakdown: [
      { key: "lasts", label: "Money lasts", value: run.runsOutMonth === null ? `Beyond the ${lastsText(globals.horizonMonths)} horizon` : lastsText(run.runsOutMonth - 1), format: "text" },
      { key: "totalWithdrawn", label: "Total withdrawn (pre-tax)", value: run.totalWithdrawn, format: "inr" },
      { key: "finalBalance", label: "Balance left at the horizon", value: run.finalBalance, format: "inr" },
      {
        key: "tax", label: "Tax on the gain in withdrawals", value: run.totalTax, format: "inr",
        note: equity
          ? `Only the gain inside each withdrawal is taxed: ${EQUITY_STCG_PCT}% within ${EQUITY_LONG_TERM_MONTHS} months, then ${EQUITY_LTCG_PCT}% above ₹${EQUITY_EXEMPT.toLocaleString("en-IN")} a financial year.`
          : `Only the gain inside each withdrawal is taxed, at the ${globals.taxSlabPct}% slab.`,
      },
    ],
  });
}

export default defineCalculator({
  manifest: { id: "swp", name: "Systematic Withdrawal (SWP)", category: "Investing", version: "1.0.0", icon: "💸", securitiesExposure: true, blurb: "How long will my savings last at this monthly withdrawal?" },
  schema,
  compute,
});
