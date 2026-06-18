import { type Inputs } from "../lib/car-finance";
import { inrShort } from "../lib/format";
import { CarPicker } from "./CarPicker";
import type { CarSelection } from "../lib/car-selection";

interface InputPanelProps {
  inputs: Inputs;
  car: CarSelection;
  onInputChange: (patch: Partial<Inputs>) => void;
  /** Edits ex-showroom price AND re-derives road tax (band-by-price). */
  onPriceChange: (n: number) => void;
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

function MoneyField({
  label,
  badge,
  value,
  suffix,
  ariaLabel,
  onChange,
}: {
  label: string;
  badge: string;
  value: number;
  suffix: string;
  ariaLabel: string;
  onChange: (n: number) => void;
}) {
  return (
    <div className="field">
      <label>
        {label} <b>{badge}</b>
      </label>
      <div className="input-wrap">
        <span className="sym">₹</span>
        <input
          className="num"
          type="number"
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
export function InputPanel({ inputs, car, onInputChange, onPriceChange, onCarChange }: InputPanelProps) {
  return (
    <div className="card panel panel-top">
      <CarPicker
        car={car}
        price={inputs.price}
        gstPct={inputs.gstPct}
        roadTaxPct={inputs.roadTaxPct}
        onCarChange={onCarChange}
      />

      <div className="panel-grid">
        <MoneyField
          label="Ex-showroom price"
          badge={inrShort(inputs.price)}
          value={inputs.price}
          suffix={car.manual ? "manual" : "auto"}
          ariaLabel="Car price"
          onChange={onPriceChange}
        />
        <MoneyField
          label="Loan amount"
          badge={inrShort(inputs.loan)}
          value={inputs.loan}
          suffix="financed"
          ariaLabel="Loan amount"
          onChange={(n) => onInputChange({ loan: n })}
        />
        <Field
          label="Base interest"
          value={inputs.ratePct}
          suffix="% p.a."
          ariaLabel="Interest rate"
          step="0.1"
          onChange={(n) => onInputChange({ ratePct: n })}
        />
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
        <Field
          label="Personal slab"
          value={inputs.slabPct}
          suffix="%"
          ariaLabel="Tax slab"
          onChange={(n) => onInputChange({ slabPct: n })}
        />
        <Field
          label="Company rate"
          value={inputs.corpPct}
          suffix="%"
          ariaLabel="Company tax rate"
          step="0.01"
          onChange={(n) => onInputChange({ corpPct: n })}
        />
        <Field
          label="Business use"
          badge={`${inputs.bizPct.toFixed(0)}%`}
          value={inputs.bizPct}
          suffix="% (biz)"
          ariaLabel="Business use"
          onChange={(n) => onInputChange({ bizPct: n })}
        />
      </div>

      <details className="assump">
        <summary>
          <span className="left">📌 Running costs &amp; assumptions</span>
          <span className="caret">▾</span>
        </summary>
        <div className="assump-body">
          <div className="sub-label">Running costs (per year)</div>
          <ARow label="Fuel / yr" value={inputs.fuelYr} ariaLabel="Fuel per year" money onChange={(n) => onInputChange({ fuelYr: n })} />
          <ARow label="Maintenance (yr 1)" value={inputs.maintYr1} ariaLabel="Maintenance year 1" money suffix="+25%/yr" onChange={(n) => onInputChange({ maintYr1: n })} />
          <ARow label="Insurance (yr 1)" value={inputs.insYr1} ariaLabel="Insurance year 1" money suffix="−10%/yr" onChange={(n) => onInputChange({ insYr1: n })} />
          <ARow label="Tolls / parking / yr" value={inputs.miscYr} ariaLabel="Tolls and parking per year" money onChange={(n) => onInputChange({ miscYr: n })} />

          <div className="sub-label">Financial</div>
          <ARow label="Lease rental / yr (of price)" value={inputs.leasePct} ariaLabel="Lease rental percent" suffix="%" onChange={(n) => onInputChange({ leasePct: n })} />
          <ARow label="Opportunity cost" value={inputs.oppPct} ariaLabel="Opportunity cost" suffix="%" onChange={(n) => onInputChange({ oppPct: n })} />
          <ARow label="Resale drop / yr" value={inputs.resaleDropPct} ariaLabel="Resale drop per year" suffix="%" onChange={(n) => onInputChange({ resaleDropPct: n })} />
          <ARow label="CTC perquisite / mo" value={inputs.perqMonthly} ariaLabel="CTC perquisite per month" money onChange={(n) => onInputChange({ perqMonthly: n })} />

          <div className="sub-label">Commercial registration (yellow-board actors)</div>
          <ARow label="Insurance uplift" value={inputs.commercialInsUpliftPct} ariaLabel="Commercial insurance uplift" suffix="%" onChange={(n) => onInputChange({ commercialInsUpliftPct: n })} />
          <ARow label="Extra registration" value={inputs.commercialRegExtra} ariaLabel="Commercial registration extra" money onChange={(n) => onInputChange({ commercialRegExtra: n })} />
        </div>
      </details>
    </div>
  );
}
