import {
  ACTORS,
  actorTaxRate,
  actorLoanRatePct,
  actorBuyPrice,
  actorLoanAmount,
  type Inputs,
} from "../lib/car-finance";
import { scenarioKey, colorFor } from "../lib/scenario-model";

interface ScenarioSelectorProps {
  inputs: Inputs;
  selected: ReadonlySet<string>;
  onToggle: (key: string, checked: boolean) => void;
  onClearAll: () => void;
  onActorTaxChange: (actorId: string, pct: number) => void;
  onActorRateChange: (actorId: string, pct: number) => void;
  onActorPriceChange: (actorId: string, price: number) => void;
  onActorLoanChange: (actorId: string, amount: number) => void;
  onActorBizChange: (actorId: string, pct: number) => void;
  /** For actor-conditional GLOBAL values edited in context (CTC perquisite, commercial deltas). */
  onInputChange: (patch: Partial<Inputs>) => void;
}

function parseNum(raw: string): number {
  if (raw.trim() === "") return 0;
  const n = Number(raw);
  return Number.isFinite(n) ? n : 0;
}

/**
 * The actor × mode tree. Each actor card owns EVERYTHING that genuinely differs by buyer:
 * buy price, tax %, loan + interest (loan actors), business-use % (business actors),
 * perquisite (CTC), commercial deltas (yellow-board) — nothing duplicated at the top.
 */
export function ScenarioSelector({
  inputs,
  selected,
  onToggle,
  onClearAll,
  onActorTaxChange,
  onActorRateChange,
  onActorPriceChange,
  onActorLoanChange,
  onActorBizChange,
  onInputChange,
}: ScenarioSelectorProps) {
  return (
    <div className="selector" style={{ borderTop: 0, paddingTop: 0, marginTop: 0 }}>
      <div className="sel-top">
        <span className="section-label">Buyer types — each owns its price, loan, rates &amp; use</span>
        <button className="mini" type="button" onClick={onClearAll}>
          clear all
        </button>
      </div>
      <div id="actor-list" data-testid="actor-list">
        {ACTORS.map((actor) => {
          const hasLoan = actor.modes.some((m) => m.key === "loan");
          const isCtc = actor.special === "ctc";
          const taxPct = +(actorTaxRate(actor, inputs) * 100).toFixed(2);
          const ratePct = +actorLoanRatePct(actor, inputs).toFixed(2);
          const buyPrice = actorBuyPrice(actor, inputs);
          const loanAmt = actorLoanAmount(actor, inputs);
          const bizPct = inputs.actorBizPct?.[actor.id] ?? inputs.bizPct;
          return (
            <div className="actor" key={actor.id}>
              <div className="actor-h">
                <span className="an">{actor.name}</span>
                <span className="anote">{actor.note}</span>
              </div>
              <div className="actor-rates">
                <label className="rate-fld">
                  Tax %
                  <input
                    type="number"
                    step="0.01"
                    aria-label={`${actor.name} tax rate`}
                    value={taxPct}
                    onChange={(e) => onActorTaxChange(actor.id, parseNum(e.target.value))}
                  />
                </label>

                {!isCtc ? (
                  <label className="rate-fld price">
                    Buy ₹
                    <input
                      type="number"
                      aria-label={`${actor.name} buy price`}
                      value={inputs.actorPrice?.[actor.id] ?? buyPrice}
                      onChange={(e) => onActorPriceChange(actor.id, parseNum(e.target.value))}
                    />
                  </label>
                ) : null}

                {hasLoan ? (
                  <>
                    <label className="rate-fld price">
                      Loan ₹
                      <input
                        type="number"
                        aria-label={`${actor.name} loan amount`}
                        value={inputs.actorLoan?.[actor.id] ?? loanAmt}
                        onChange={(e) => onActorLoanChange(actor.id, parseNum(e.target.value))}
                      />
                    </label>
                    <label className="rate-fld">
                      Interest %
                      <input
                        type="number"
                        step="0.1"
                        aria-label={`${actor.name} interest rate`}
                        value={ratePct}
                        onChange={(e) => onActorRateChange(actor.id, parseNum(e.target.value))}
                      />
                    </label>
                  </>
                ) : null}

                {actor.biz ? (
                  <label className="rate-fld">
                    Business use %
                    <input
                      type="number"
                      aria-label={`${actor.name} business use`}
                      value={bizPct}
                      onChange={(e) => onActorBizChange(actor.id, parseNum(e.target.value))}
                    />
                  </label>
                ) : null}

                {isCtc ? (
                  <label className="rate-fld price">
                    Perquisite ₹/mo
                    <input
                      type="number"
                      aria-label={`${actor.name} perquisite`}
                      value={inputs.perqMonthly}
                      onChange={(e) => onInputChange({ perqMonthly: parseNum(e.target.value) })}
                    />
                  </label>
                ) : null}

                {actor.commercialReg ? (
                  <>
                    <label className="rate-fld">
                      Comm. ins +%
                      <input
                        type="number"
                        aria-label={`${actor.name} commercial insurance uplift`}
                        value={inputs.commercialInsUpliftPct}
                        onChange={(e) => onInputChange({ commercialInsUpliftPct: parseNum(e.target.value) })}
                      />
                    </label>
                    <label className="rate-fld price">
                      Comm. reg ₹
                      <input
                        type="number"
                        aria-label={`${actor.name} commercial registration extra`}
                        value={inputs.commercialRegExtra}
                        onChange={(e) => onInputChange({ commercialRegExtra: parseNum(e.target.value) })}
                      />
                    </label>
                  </>
                ) : null}
              </div>
              <div className="fins">
                {actor.modes.map((m) => {
                  const key = scenarioKey(actor.id, m.key);
                  const on = selected.has(key);
                  return (
                    <label className={`chk ${on ? "on" : ""}`} key={key} data-key={key}>
                      <input
                        type="checkbox"
                        checked={on}
                        data-key={key}
                        aria-label={`${actor.name} · ${m.label}`}
                        onChange={(e) => onToggle(key, e.target.checked)}
                      />
                      <span className="sw" style={{ background: colorFor(key) }}></span>
                      {m.label}
                    </label>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
