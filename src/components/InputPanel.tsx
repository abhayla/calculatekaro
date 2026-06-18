import { type Inputs } from "../lib/car-finance";
import { CarSpecs } from "./CarSpecs";
import type { CarSelection } from "../lib/car-selection";

interface InputPanelProps {
  inputs: Inputs;
  car: CarSelection;
  onInputChange: (patch: Partial<Inputs>) => void;
  onCarChange: (next: CarSelection) => void;
}

/** Parse a numeric input; blank / non-numeric -> 0. */
function parseNum(raw: string): number {
  if (raw.trim() === "") return 0;
  const n = Number(raw);
  return Number.isFinite(n) ? n : 0;
}

function Field({
  label,
  badge,
  value,
  suffix,
  ariaLabel,
  step,
  onChange,
}: {
  label: string;
  badge?: string;
  value: number;
  suffix: string;
  ariaLabel: string;
  step?: string;
  onChange: (n: number) => void;
}) {
  return (
    <div className="field">
      <label>
        {label}
        {badge !== undefined ? <b>{badge}</b> : null}
      </label>
      <div className="input-wrap">
        <input
          className="num"
          type="number"
          step={step}
          aria-label={ariaLabel}
          value={value}
          onChange={(e) => onChange(parseNum(e.target.value))}
        />
        <span className="suffix">{suffix}</span>
      </div>
    </div>
  );
}

function ARow({
  label,
  value,
  ariaLabel,
  money,
  suffix,
  onChange,
}: {
  label: string;
  value: number;
  ariaLabel: string;
  money?: boolean;
  suffix?: string;
  onChange: (n: number) => void;
}) {
  return (
    <div className="arow">
      <span className="k">{label}</span>
      <span className="ainput">
        {money ? <span style={{ color: "var(--ink-faint)", fontSize: "11px" }}>₹</span> : null}
        <input
          className="num"
          type="number"
          aria-label={ariaLabel}
          value={value}
          onChange={(e) => onChange(parseNum(e.target.value))}
        />
        {suffix ? <span className="suffix">{suffix}</span> : null}
      </span>
    </div>
  );
}

/**
 * Top input panel: pick the car (auto-derives GST + road tax), then the loan /
 * holding terms, with running-cost & financial assumptions collapsed below.
 */
export function InputPanel({ inputs, car, onInputChange, onCarChange }: InputPanelProps) {
  return (
    <div className="card panel panel-top">
      <CarSpecs car={car} inputs={inputs} onCarChange={onCarChange} onInputChange={onInputChange} />

      {/* Top level holds ONLY what's common to the car + the comparison horizon.
          Anything that differs by buyer (price, loan, interest, tax, business-use,
          perquisite, commercial deltas) lives on the per-actor cards in section 2. */}
      <div className="panel-grid">
        <Field
          label="Tenure"
          value={inputs.tenureMonths}
          suffix="months"
          ariaLabel="Tenure"
          onChange={(n) => onInputChange({ tenureMonths: n })}
        />
        <Field
          label="Hold for"
          value={inputs.years}
          suffix="years"
          ariaLabel="Hold years"
          onChange={(n) => onInputChange({ years: n })}
        />
      </div>

      <details className="assump">
        <summary>
          <span className="left">📌 Running costs &amp; assumptions (this car)</span>
          <span className="caret">▾</span>
        </summary>
        <div className="assump-body">
          <div className="sub-label">Running costs (per year)</div>
          <ARow label="Fuel / yr" value={inputs.fuelYr} ariaLabel="Fuel per year" money onChange={(n) => onInputChange({ fuelYr: n })} />
          <ARow label="Maintenance (yr 1)" value={inputs.maintYr1} ariaLabel="Maintenance year 1" money suffix="+25%/yr" onChange={(n) => onInputChange({ maintYr1: n })} />
          <ARow label="Insurance (yr 1)" value={inputs.insYr1} ariaLabel="Insurance year 1" money suffix="−10%/yr" onChange={(n) => onInputChange({ insYr1: n })} />
          <ARow label="Tolls / parking / yr" value={inputs.miscYr} ariaLabel="Tolls and parking per year" money onChange={(n) => onInputChange({ miscYr: n })} />

          <div className="sub-label">Financial (common)</div>
          <ARow label="Lease rental / yr (of price)" value={inputs.leasePct} ariaLabel="Lease rental percent" suffix="%" onChange={(n) => onInputChange({ leasePct: n })} />
          <ARow label="Opportunity cost" value={inputs.oppPct} ariaLabel="Opportunity cost" suffix="%" onChange={(n) => onInputChange({ oppPct: n })} />
          <ARow label="Resale drop / yr" value={inputs.resaleDropPct} ariaLabel="Resale drop per year" suffix="%" onChange={(n) => onInputChange({ resaleDropPct: n })} />
        </div>
      </details>
    </div>
  );
}
