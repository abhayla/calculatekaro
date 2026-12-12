import type { CalculatorViewProps } from "../core/views";
import { inr, inrShort } from "../../lib/format";
import { REBATE, slabBreakdown } from "../../lib/income-tax";
import { TAX_YEAR_LABEL } from "../../lib/tax-year";
import { salaryParams } from "./index";
import { EMPLOYER_RETIREMENT_CAP, takeHome, taxLevers } from "./take-home";

function lakhLabel(amount: number) {
  return `₹${amount / 100_000} lakh`;
}
const lakh = lakhLabel;
const signed = (value: number) => (value < 0 ? `−${inr(-value)}` : inr(value));
const REBATE_LIMIT_LABEL = lakhLabel(REBATE.ceiling);
const RETIREMENT_CAP_LABEL = lakhLabel(EMPLOYER_RETIREMENT_CAP);
const slabLabel = (lower: number, upper: number) => (!Number.isFinite(upper) ? `Above ${lakh(lower)}` : lower === 0 ? `Up to ${lakh(upper)}` : `${lakh(lower)} to ${lakh(upper)}`);

/** Salary result: in-hand a month, the path from CTC to in-hand, how the tax is worked out, and the two new-regime ways to pay less tax. */
export default function SalaryView({ inputs }: CalculatorViewProps) {
  const p = salaryParams(inputs);
  const t = takeHome(p);
  const levers = taxLevers(p);
  const path: { label: string; value: number; total?: boolean }[] = [
    { label: "CTC", value: p.ctc },
    { label: "Employer PF", value: -t.employerPf },
    { label: "Gratuity set aside", value: -t.gratuity },
    { label: "Employer NPS", value: -t.employerNps },
    { label: "Car lease paid by employer", value: -t.carLease },
    { label: "Gross salary", value: t.grossSalary, total: true },
    { label: "Your PF contribution", value: -t.employeePf },
    { label: "Professional tax", value: -t.professionalTax },
    { label: "Income tax and cess", value: -t.tax.totalTax },
    { label: "In hand a year", value: t.takeHomeYear, total: true },
  ].filter((line) => line.total || line.label === "CTC" || Math.abs(line.value) >= 0.5);
  const afterReliefs = t.tax.baseTax - t.tax.rebate - t.tax.marginalRelief;

  if (t.overAllocated) {
    return (
      <div className="rv-view">
        <p className="rv-headline" data-testid="salary-headline">These inputs do not fit together</p>
        <p className="rv-caption">Employer PF, gratuity, NPS and the car lease add up to more than the CTC, so no cash salary is left. Lower one of them.</p>
      </div>
    );
  }

  return (
    <div className="rv-view">
      <p className="rv-headline" data-testid="salary-headline">In hand: {inrShort(t.takeHomeMonth)} a month</p>
      <p className="rv-caption">{inr(Math.round(t.takeHomeMonth))} a month, {inr(Math.round(t.takeHomeYear))} a year. New tax regime, {TAX_YEAR_LABEL}. No raise or bonus assumed.</p>

      <h3>From CTC to in hand</h3>
      <dl className="rv-lines" data-testid="salary-path">
        {path.map((line) => (
          <div key={line.label} className={line.total ? "total" : undefined}><dt>{line.label}</dt><dd>{signed(Math.round(line.value))}</dd></div>
        ))}
      </dl>

      <h3>How your tax is worked out</h3>
      <div className="ws-scroll">
        <table className="ws-table rv-plain" aria-label="Income tax working">
          <tbody>
            <tr><th scope="row">Gross salary</th><td>{inr(Math.round(t.grossSalary))}</td></tr>
            {t.carPerquisite > 0 ? <tr><th scope="row">Taxable value of the leased car</th><td>{inr(t.carPerquisite)}</td></tr> : null}
            {t.retirementExcess > 0 ? <tr><th scope="row">Employer PF and NPS above {RETIREMENT_CAP_LABEL}</th><td>{inr(Math.round(t.retirementExcess))}</td></tr> : null}
            <tr><th scope="row">Standard deduction</th><td>{signed(-t.standardDeduction)}</td></tr>
            <tr className="rv-total"><th scope="row">Taxable income</th><td>{inr(Math.round(t.tax.taxable))}</td></tr>
            {slabBreakdown(t.tax.taxable).map((row) => (
              <tr key={row.lower}><th scope="row">{slabLabel(row.lower, row.upper)} at {Math.round(row.rate * 100)}%</th><td>{inr(Math.round(row.taxForSlab))}</td></tr>
            ))}
            {t.tax.rebate > 0 ? <tr><th scope="row">Rebate (taxable income up to {REBATE_LIMIT_LABEL})</th><td>{signed(-Math.round(t.tax.rebate))}</td></tr> : null}
            {t.tax.marginalRelief > 0 ? <tr><th scope="row">Relief just above {REBATE_LIMIT_LABEL}</th><td>{signed(-Math.round(t.tax.marginalRelief))}</td></tr> : null}
            {t.tax.surcharge > 0 ? <tr><th scope="row">Surcharge</th><td>{inr(Math.round(t.tax.surcharge))}</td></tr> : null}
            <tr><th scope="row">Health and education cess at 4%</th><td>{inr(Math.round(t.tax.cess))}</td></tr>
            <tr className="rv-total"><th scope="row">Income tax and cess</th><td>{inr(Math.round(t.tax.totalTax))}</td></tr>
          </tbody>
        </table>
      </div>
      {afterReliefs <= 0 && t.tax.taxable > 0 ? <p className="rv-caption">No income tax: taxable income is within {REBATE_LIMIT_LABEL}, so the rebate cancels the slab tax.</p> : null}

      {levers.length > 0 ? (
        <>
          <h3>Ways to pay less tax</h3>
          <ul className="rv-why" data-testid="salary-levers">
            {levers.map((lever) => (
              <li key={lever.key}>
                <b>{lever.title}:</b>{" "}
                {lever.taxSaved >= 1
                  ? `saves ${inr(Math.round(lever.taxSaved))} of tax a year. ${inr(Math.round(lever.moved))} a year moves out of cash salary, so in hand ${lever.takeHomeChange < 0 ? "falls" : "rises"} by ${inr(Math.abs(Math.round(lever.takeHomeChange)))} a year.`
                  : "no tax to save at this salary."}{" "}
                {lever.note}
              </li>
            ))}
          </ul>
        </>
      ) : null}
      <p className="rv-caption">
        The new regime allows no HRA, 80C, 80D or home-loan interest deduction, so they are not asked. Planning estimate, not tax advice; your payslip can differ by
        allowances, bonus timing and state rules.
      </p>
    </div>
  );
}
