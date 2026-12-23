import { defaultsFor } from "../core/schema-validation";
import { loanRule } from "../core/loan-rules-constants";
import type { CalculatorViewProps } from "../core/views";
import { YearMonthTable } from "../../components/YearMonthTable";
import { inr } from "../../lib/format";
import { monthRowAtOffset, type MonthRow, type YearMonthColumn } from "../../lib/year-month-table";
import balanceTransfer, { captionsFor, headlineFor, switchPlan } from "./index";
import { shortDateText } from "./dates";

const COLUMNS: YearMonthColumn[] = [
  { key: "stay", label: "Old loan: you pay", kind: "flow" },
  { key: "switch", label: "New loan: you pay, with cost", kind: "flow" },
  { key: "ahead", label: "Ahead by", kind: "balance" },
];
const RULES = loanRule("rbi-prepayment");

function monthRows(inputs: CalculatorViewProps["inputs"], startDate: string): MonthRow[] {
  const typed = { ...defaultsFor(balanceTransfer.schema), ...inputs };
  const plan = switchPlan(typed);
  const cost = Number(typed.switchCost);
  return plan.ahead.map((ahead, m) => {
    const stay = m >= 1 && m <= plan.n0 ? plan.e0 : undefined;
    const switched = m === 0 ? (cost > 0 ? cost : undefined) : m <= plan.n1 ? plan.e1 : undefined;
    return monthRowAtOffset(m, startDate, m, { stay, switch: switched, ahead }, m === 0 ? "Switch day" : undefined);
  });
}

export default function BalanceTransferView({ inputs, globals }: CalculatorViewProps) {
  const typed = { ...defaultsFor(balanceTransfer.schema), ...inputs };
  const plan = switchPlan(typed);
  return (
    <div className="rv-view">
      <p className="rv-headline">{headlineFor(typed, globals.startDate)}</p>
      {captionsFor(typed).map((note) => <p key={note} className="rv-caption">{note}</p>)}
      <dl className="rv-tiles">
        <div><dt>EMI now</dt><dd>{inr(plan.e0)}</dd></div>
        <div><dt>EMI after switching</dt><dd>{inr(plan.e1)}</dd></div>
        <div><dt>You pay in total if you stay</dt><dd>{inr(plan.stayTotal)}</dd></div>
        <div><dt>You pay in total if you switch</dt><dd>{inr(plan.switchTotal)}</dd></div>
      </dl>
      <p className="rv-caption">Rules as of {shortDateText(RULES.checkedOn)}: {RULES.summary.charAt(0).toLowerCase()}{RULES.summary.slice(1)} A fixed-rate or older loan can still charge, so put any such charge in the cost of switching.</p>
      <p className="rv-caption">Totals are simple sums of payments, as banks show them. The cost is paid from your pocket on the day you switch; the new loan takes over exactly what you owe.</p>
      <p className="rv-caption">Ahead by is how far in front switching is as the months pass; the last figure is the total saving (a minus means you lose).</p>
      <YearMonthTable ariaLabel="Payments by year if you stay and if you switch" columns={COLUMNS} months={monthRows(inputs, globals.startDate)} negativeColumns={["ahead"]} />
    </div>
  );
}
