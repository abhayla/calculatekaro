import { useState } from "react";
import { inrShort } from "../../lib/format";
import { RowsEditor } from "./RowsEditor";
import type { InputError, InputField, InputSchema, InputValue, InputValues, RowValue } from "../../calculators/core/types";

interface SchemaFormProps {
  schema: InputSchema;
  values: InputValues;
  errors: InputError[];
  idPrefix: string;
  onChange: (key: string, value: InputValue) => void;
}

function suffixFor(field: InputField): string {
  switch (field.type) {
    case "amount":
      return "₹";
    case "quantity":
      return field.unit;
    case "percent":
    case "duration":
      return field.unit;
    default:
      return "";
  }
}

function FieldControl({ field, value, id, onChange }: { field: Exclude<InputField, { type: "series" | "rows" }>; value: InputValue; id: string; onChange: (v: InputValue) => void }) {
  switch (field.type) {
    case "select":
      return (
        <select id={id} value={String(value)} onChange={(e) => onChange(e.target.value)}>
          {field.options.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
      );
    case "toggle":
      return <input id={id} type="checkbox" checked={Boolean(value)} onChange={(e) => onChange(e.target.checked)} />;
    case "date":
      return <input id={id} type="date" value={String(value)} onChange={(e) => onChange(e.target.value)} />;
    default:
      return (
        <input
          id={id}
          type="number"
          inputMode="decimal"
          value={Number.isFinite(value as number) ? (value as number) : ""}
          min={field.min}
          max={field.max}
          step={field.type === "quantity" || (field.type === "amount" && field.fractional) ? "any" : field.type === "amount" ? 1000 : field.type === "duration" ? 0.25 : 0.1}
          onChange={(e) => onChange(e.target.value === "" ? (field.optional ? null : Number.NaN) : Number(e.target.value))}
        />
      );
  }
}

/** Auto-generates a form from a calculator's declarative input schema. No per-calculator UI. */
export function SchemaForm({ schema, values, errors, idPrefix, onChange }: SchemaFormProps) {
  const [showAdvanced, setShowAdvanced] = useState(false);
  const applies = (f: InputField) => !f.hidden && (!f.showWhen || [f.showWhen.equals].flat().includes(values[f.showWhen.key] as string | boolean));
  const typed = schema.filter((f) => f.type !== "series" && applies(f));
  const basic = typed.filter((f) => !f.advanced);
  const advanced = typed.filter((f) => f.advanced);
  const errorFor = (key: string): string | undefined => errors.filter((e) => e.key === key).map((e) => e.message).join(" ") || undefined;

  const renderField = (field: InputField) => {
    if (field.type === "series") return null;
    if (field.type === "rows") {
      return (
        <RowsEditor key={field.key} field={field} rows={(values[field.key] as RowValue[] | undefined) ?? field.default} idPrefix={`${idPrefix}-${field.key}`} error={errorFor(field.key)} onChange={(rows) => onChange(field.key, rows)} />
      );
    }
    const id = `${idPrefix}-${field.key}`;
    const value = values[field.key];
    const err = errorFor(field.key);
    return (
      <div className="wsf-field" key={field.key}>
        <label htmlFor={id}>{field.label}</label>
        <div className="wsf-control">
          <FieldControl field={field} value={value} id={id} onChange={(v) => onChange(field.key, v)} />
          <span className="wsf-unit">{suffixFor(field)}</span>
        </div>
        {field.type === "amount" && !field.fractional && typeof value === "number" && Number.isFinite(value) ? (
          <span className="wsf-hint">{inrShort(value)}</span>
        ) : null}
        {field.help ? <span className="wsf-help">{field.help}</span> : null}
        {err ? (
          <span className="wsf-error" role="alert">
            {err}
          </span>
        ) : null}
      </div>
    );
  };

  return (
    <div className="wsf">
      {basic.map(renderField)}
      {advanced.length > 0 ? (
        <>
          <button type="button" className="wsf-adv" aria-expanded={showAdvanced} onClick={() => setShowAdvanced((v) => !v)}>
            {showAdvanced ? "Hide advanced" : "Advanced"}
          </button>
          {showAdvanced ? advanced.map(renderField) : null}
        </>
      ) : null}
    </div>
  );
}
