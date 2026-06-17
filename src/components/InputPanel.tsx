import { ACTORS, type Inputs } from "../lib/car-finance";
import { inrShort } from "../lib/format";
import { scenarioKey, colorFor } from "../lib/scenario-model";

interface InputPanelProps {
  inputs: Inputs;
  selected: ReadonlySet<string>;
  onInputChange: (patch: Partial<Inputs>) => void;
  onToggle: (key: string, checked: boolean) => void;
  onClearAll: () => void;
}

/** Parse a numeric input; blank / non-numeric -> 0. */
function parseNum(raw: string): number {
  if (raw.trim() === "") return 0;
  const n = Number(raw);
  return Number.isFinite(n) ? n : 0;
}

/** One labelled number field used for the headline inputs. */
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

/** A ₹-prefixed field (price / loan). */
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

/** A compact assumption row (₹ or % editor). */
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

export function InputPanel({
  inputs,
  selected,
  onInputChange,
  onToggle,
  onClearAll,
}: InputPanelProps) {
  return (
    <aside className="card panel">
      <div className="panel-head">
        <div className="chip" aria-hidden="true">
          ⚙️
        </div>
        <h2>Inputs</h2>
      </div>

      <MoneyField
        label="Car price (ex-showroom)"
        badge={inrShort(inputs.price)}
        value={inputs.price}
        suffix="ex-showroom"
        ariaLabel="Car price"
        onChange={(n) => onInputChange({ price: n })}
      />
      <MoneyField
        label="Loan amount"
        badge={inrShort(inputs.loan)}
        value={inputs.loan}
        suffix="financed"
        ariaLabel="Loan amount"
        onChange={(n) => onInputChange({ loan: n })}
      />

      <div className="row2">
        <Field
          label="Interest"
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
      </div>

      <div className="row2">
        <Field
          label="Hold for"
          value={inputs.years}
          suffix="years"
          ariaLabel="Hold years"
          onChange={(n) => onInputChange({ years: n })}
        />
        <Field
          label="Tax slab"
          value={inputs.slabPct}
          suffix="%"
          ariaLabel="Tax slab"
          onChange={(n) => onInputChange({ slabPct: n })}
        />
      </div>

      <Field
        label="Business use"
        badge={`${inputs.bizPct.toFixed(0)}%`}
        value={inputs.bizPct}
        suffix="% (business actors)"
        ariaLabel="Business use"
        onChange={(n) => onInputChange({ bizPct: n })}
      />

      <details className="assump" open>
        <summary>
          <span>📌 Assumptions &amp; running costs</span>
          <span>▾</span>
        </summary>
        <div className="assump-body">
          <div className="sub-label">Running costs (per year)</div>
          <ARow
            label="Fuel / yr"
            value={inputs.fuelYr}
            ariaLabel="Fuel per year"
            money
            onChange={(n) => onInputChange({ fuelYr: n })}
          />
          <ARow
            label="Maintenance (yr 1)"
            value={inputs.maintYr1}
            ariaLabel="Maintenance year 1"
            money
            suffix="+25%/yr"
            onChange={(n) => onInputChange({ maintYr1: n })}
          />
          <ARow
            label="Insurance (yr 1)"
            value={inputs.insYr1}
            ariaLabel="Insurance year 1"
            money
            suffix="−10%/yr"
            onChange={(n) => onInputChange({ insYr1: n })}
          />
          <ARow
            label="Tolls / parking / yr"
            value={inputs.miscYr}
            ariaLabel="Tolls and parking per year"
            money
            onChange={(n) => onInputChange({ miscYr: n })}
          />

          <div className="sub-label">One-time &amp; financial</div>
          <ARow
            label="GST in price (18/40/5 EV)"
            value={inputs.gstPct}
            ariaLabel="GST in price"
            suffix="%"
            onChange={(n) => onInputChange({ gstPct: n })}
          />
          <ARow
            label="Road tax (of price)"
            value={inputs.roadTaxPct}
            ariaLabel="Road tax percent"
            suffix="%"
            onChange={(n) => onInputChange({ roadTaxPct: n })}
          />
          <ARow
            label="Lease rental / yr (of price)"
            value={inputs.leasePct}
            ariaLabel="Lease rental percent"
            suffix="%"
            onChange={(n) => onInputChange({ leasePct: n })}
          />
          <ARow
            label="Company tax rate"
            value={inputs.corpPct}
            ariaLabel="Company tax rate"
            suffix="%"
            onChange={(n) => onInputChange({ corpPct: n })}
          />
          <ARow
            label="Opportunity cost"
            value={inputs.oppPct}
            ariaLabel="Opportunity cost"
            suffix="%"
            onChange={(n) => onInputChange({ oppPct: n })}
          />
          <ARow
            label="Resale drop / yr"
            value={inputs.resaleDropPct}
            ariaLabel="Resale drop per year"
            suffix="%"
            onChange={(n) => onInputChange({ resaleDropPct: n })}
          />
          <ARow
            label="CTC perquisite / mo"
            value={inputs.perqMonthly}
            ariaLabel="CTC perquisite per month"
            money
            onChange={(n) => onInputChange({ perqMonthly: n })}
          />
        </div>
      </details>

      <div className="selector">
        <div className="sel-top">
          <span className="section-label">Scenarios to compare</span>
          <button className="mini" type="button" onClick={onClearAll}>
            clear all
          </button>
        </div>
        <div id="actor-list" data-testid="actor-list">
          {ACTORS.map((actor) => (
            <div className="actor" key={actor.id}>
              <div className="actor-h">
                <span className="an">{actor.name}</span>
                <span className="anote">{actor.note}</span>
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
          ))}
        </div>
      </div>
    </aside>
  );
}
