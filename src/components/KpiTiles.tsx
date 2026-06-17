import type { ScenarioSet } from "../lib/car-finance";
import { SCENARIO_META, type ScenarioKey } from "../lib/chart-geometry";
import { inrLakh, inrGroup } from "../lib/format";

interface KpiTilesProps {
  set: ScenarioSet;
  winner: ScenarioKey;
  loanAmount: number;
  annualRatePct: number;
  tenureMonths: number;
}

export function KpiTiles({ set, winner, loanAmount, annualRatePct, tenureMonths }: KpiTilesProps) {
  const winnerCost = set[winner].netEffectiveCost;
  const baseline = set.personCash.netEffectiveCost;
  const savings = baseline - winnerCost;
  const savingsPct = baseline > 0 ? (savings / baseline) * 100 : 0;

  // EMI / total interest come from the company-loan scenario (same financing terms).
  const emi = set.companyLoan.emi;
  const totalInterest = set.companyLoan.totalInterest;

  const meta = SCENARIO_META[winner];
  const bestLabel = `${meta.group === "PERSON" ? "Person" : "Company"} · ${meta.financing}`;

  return (
    <section className="kpis">
      <div className="kpi k-win">
        <span className="kbadge win">★ BEST</span>
        <div className="klabel">Best option</div>
        <div className="kval">{bestLabel}</div>
        <div className="ksub">Lowest net effective cost</div>
      </div>
      <div className="kpi k-save">
        <span className="kbadge save">−{savingsPct.toFixed(1)}%</span>
        <div className="klabel">You save</div>
        <div className="kval num">{inrLakh(savings, 2)}</div>
        <div className="ksub">vs Person · cash</div>
      </div>
      <div className="kpi k-emi">
        <div className="klabel">Monthly EMI</div>
        <div className="kval num">₹{inrGroup(emi)}</div>
        <div className="ksub">× {tenureMonths} months</div>
      </div>
      <div className="kpi k-int">
        <div className="klabel">Total interest</div>
        <div className="kval num">{inrLakh(totalInterest, 2)}</div>
        <div className="ksub">
          on {inrLakh(loanAmount, 2)} @ {annualRatePct}%
        </div>
      </div>
    </section>
  );
}
