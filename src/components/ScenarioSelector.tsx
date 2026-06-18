import { ACTORS, actorTaxRate, actorLoanRatePct, actorBuyPrice, type Inputs } from "../lib/car-finance";
import { scenarioKey, colorFor } from "../lib/scenario-model";
import { inrShort } from "../lib/format";

interface ScenarioSelectorProps {
  inputs: Inputs;
  selected: ReadonlySet<string>;
  onToggle: (key: string, checked: boolean) => void;
  onClearAll: () => void;
  onActorTaxChange: (actorId: string, pct: number) => void;
  onActorRateChange: (actorId: string, pct: number) => void;
  onActorPriceChange: (actorId: string, price: number) => void;
}

function parseNum(raw: string): number {
  if (raw.trim() === "") return 0;
  const n = Number(raw);
  return Number.isFinite(n) ? n : 0;
}

/** The actor × mode tree — each actor shows its OWN editable tax % and loan rate %. */
export function ScenarioSelector({
  inputs,
  selected,
  onToggle,
  onClearAll,
  onActorTaxChange,
  onActorRateChange,
  onActorPriceChange,
}: ScenarioSelectorProps) {
  return (
    <div className="selector" style={{ borderTop: 0, paddingTop: 0, marginTop: 0 }}>
      <div className="sel-top">
        <span className="section-label">Buyer types — each with its own tax, interest &amp; buy price</span>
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
                {hasLoan ? (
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
                ) : (
                  <span className="rate-na">no loan</span>
                )}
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
                <span className="rate-na" title="default — same sticker for every buyer">
                  {isCtc ? "employer-owned" : inrShort(buyPrice)}
                </span>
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
