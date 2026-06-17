import type { Assumptions, CarInputs } from "../lib/car-finance";
import { inr } from "../lib/format";
import { GearIcon, CaretIcon, ParamsIcon } from "./icons";

interface InputPanelProps {
  inputs: CarInputs;
  assumptions: Assumptions;
  onInputChange: (patch: Partial<CarInputs>) => void;
  onAssumptionChange: (patch: Partial<Assumptions>) => void;
}

/** Parse a possibly-grouped numeric string ("17,50,000") to a number; NaN -> 0. */
function parseNum(raw: string): number {
  const cleaned = raw.replace(/[^0-9.]/g, "");
  const n = Number(cleaned);
  return Number.isFinite(n) ? n : 0;
}

function pct(part: number, whole: number): number {
  if (whole <= 0) return 0;
  return Math.min(100, Math.max(0, (part / whole) * 100));
}

export function InputPanel({ inputs, assumptions, onInputChange, onAssumptionChange }: InputPanelProps) {
  const downPayment = inputs.carPrice - inputs.loanAmount;
  const downPct = pct(downPayment, inputs.carPrice);

  return (
    <aside className="card panel">
      <div className="panel-head">
        <span className="chip" aria-hidden="true">
          <ParamsIcon />
        </span>
        <h2>Deal parameters</h2>
      </div>

      <div className="field">
        <label>
          Car price <b className="num">{inr(inputs.carPrice)}</b>
        </label>
        <div className="input-wrap">
          <span className="sym">₹</span>
          <input
            className="num"
            inputMode="numeric"
            aria-label="Car price"
            value={inputs.carPrice.toLocaleString("en-IN")}
            onChange={(e) => onInputChange({ carPrice: parseNum(e.target.value) })}
          />
        </div>
        <div className="track" aria-hidden="true">
          <i style={{ width: `${pct(inputs.carPrice, 2_000_000)}%` }}></i>
        </div>
      </div>

      <div className="field">
        <label>
          Loan amount <b className="num">{inr(inputs.loanAmount)}</b>
        </label>
        <div className="input-wrap">
          <span className="sym">₹</span>
          <input
            className="num"
            inputMode="numeric"
            aria-label="Loan amount"
            value={inputs.loanAmount.toLocaleString("en-IN")}
            onChange={(e) => onInputChange({ loanAmount: parseNum(e.target.value) })}
          />
        </div>
        <div className="track" aria-hidden="true">
          <i style={{ width: `${pct(inputs.loanAmount, inputs.carPrice)}%` }}></i>
        </div>
      </div>
      <p className="note">
        Down payment = price − loan = <b className="num">{inr(downPayment)}</b> · {downPct.toFixed(0)}% of price
      </p>

      <div className="row2">
        <div className="field">
          <label>Interest p.a.</label>
          <div className="input-wrap">
            <input
              className="num"
              inputMode="decimal"
              aria-label="Interest rate"
              value={inputs.annualRatePct}
              onChange={(e) => onInputChange({ annualRatePct: parseNum(e.target.value) })}
            />
            <span className="suffix">%</span>
          </div>
          <div className="track" aria-hidden="true">
            <i style={{ width: `${pct(inputs.annualRatePct, 20)}%` }}></i>
          </div>
        </div>
        <div className="field">
          <label>Tenure</label>
          <div className="input-wrap">
            <input
              className="num"
              inputMode="numeric"
              aria-label="Tenure"
              value={inputs.tenureMonths}
              onChange={(e) => onInputChange({ tenureMonths: parseNum(e.target.value) })}
            />
            <span className="suffix">mo</span>
          </div>
          <div className="track" aria-hidden="true">
            <i style={{ width: `${pct(inputs.tenureMonths, 84)}%` }}></i>
          </div>
        </div>
      </div>

      <div className="assump">
        <details open>
          <summary>
            <span className="left">
              <GearIcon />
              Assumptions
            </span>
            <span style={{ display: "flex", alignItems: "center", gap: "8px" }}>
              <span className="badge">4</span>
              <span className="caret">
                <CaretIcon />
              </span>
            </span>
          </summary>
          <div className="assump-body">
            <div className="arow">
              <span className="k">Corporate tax</span>
              <span className="ainput">
                <input
                  className="num"
                  inputMode="decimal"
                  aria-label="Corporate tax rate"
                  value={assumptions.corpTaxRatePct}
                  onChange={(e) => onAssumptionChange({ corpTaxRatePct: parseNum(e.target.value) })}
                />
                <span className="suffix">%</span>
              </span>
            </div>
            <div className="arow">
              <span className="k">Depreciation (WDV)</span>
              <span className="ainput">
                <input
                  className="num"
                  inputMode="decimal"
                  aria-label="Depreciation rate"
                  value={assumptions.depreciationRatePct}
                  onChange={(e) => onAssumptionChange({ depreciationRatePct: parseNum(e.target.value) })}
                />
                <span className="suffix">%</span>
              </span>
            </div>
            <div className="arow">
              <span className="k">Opportunity cost</span>
              <span className="ainput">
                <input
                  className="num"
                  inputMode="decimal"
                  aria-label="Opportunity cost rate"
                  value={assumptions.oppCostRatePct}
                  onChange={(e) => onAssumptionChange({ oppCostRatePct: parseNum(e.target.value) })}
                />
                <span className="suffix">%</span>
              </span>
            </div>
            <div className="arow">
              <span className="k">Half-year depreciation</span>
              <button
                type="button"
                className={`toggle ${assumptions.halfYearDepreciation ? "pill-yes" : "pill-no"}`}
                aria-pressed={assumptions.halfYearDepreciation}
                aria-label="Toggle half-year depreciation"
                onClick={() => onAssumptionChange({ halfYearDepreciation: !assumptions.halfYearDepreciation })}
              >
                {assumptions.halfYearDepreciation ? "On" : "Off"}
              </button>
            </div>
          </div>
        </details>
      </div>

      <button className="btn-calc" type="button" aria-label="Recalculate (live)">
        Recalculate ▸
      </button>
    </aside>
  );
}
