import type { ScenarioSet } from "../lib/car-finance";
import { SCENARIO_META, SCENARIO_ORDER, type ScenarioKey } from "../lib/chart-geometry";
import { inrLakh, inrGroup } from "../lib/format";
import { PersonIcon, CompanyIcon } from "./icons";

interface ScenarioCardsProps {
  set: ScenarioSet;
  winner: ScenarioKey;
}

const SUBTITLE: Record<ScenarioKey, { heading: string; detail: (set: ScenarioSet) => string }> = {
  personCash: { heading: "Pay in full", detail: () => "No loan · personal funds" },
  personLoan: { heading: "Finance it", detail: (s) => `EMI ₹${inrGroup(s.personLoan.emi)} · no tax shield` },
  companyCash: { heading: "Pay in full", detail: () => "Depreciation shield" },
  companyLoan: { heading: "Finance it", detail: () => "Depreciation + interest shield" },
};

/** Splits a lakh string like "₹17.17L" into the numeric part and the "L" unit. */
function lakhParts(value: number): { num: string; unit: string } {
  const full = inrLakh(value, 2); // e.g. "₹17.17L"
  return { num: full.slice(0, -1), unit: "L" };
}

export function ScenarioCards({ set, winner }: ScenarioCardsProps) {
  const winnerCost = set[winner].netEffectiveCost;

  return (
    <>
      <div className="sec-title">
        <h3>Scenarios</h3>
        <small>Net effective cost — lower is better</small>
        <span className="line"></span>
      </div>
      <section className="scen">
        {SCENARIO_ORDER.map((key) => {
          const meta = SCENARIO_META[key];
          const s = set[key];
          const isWinner = key === winner;
          const delta = s.netEffectiveCost - winnerCost;
          const { num, unit } = lakhParts(s.netEffectiveCost);
          return (
            <article className={`scard ${meta.cssClass}`} key={key}>
              <div className="bar"></div>
              {isWinner && <span className="best-badge">★ BEST</span>}
              <span className="stag">
                {meta.group === "PERSON" ? <PersonIcon /> : <CompanyIcon />}
                {meta.group === "PERSON" ? "Person" : "Company"} · {meta.financing === "cash" ? "Cash" : "Loan"}
              </span>
              <h4>{SUBTITLE[key].heading}</h4>
              <div className="sml">{SUBTITLE[key].detail(set)}</div>
              <div className="big num">
                {num}
                <span className="u">{unit}</span>
              </div>
              {isWinner ? (
                <div className="delta best num">Lowest net cost ✓</div>
              ) : (
                <div className="delta up num">▲ {inrLakh(delta, 2)} vs best</div>
              )}
            </article>
          );
        })}
      </section>
    </>
  );
}
