import { useState } from "react";
import { monthYear } from "../../lib/format";
import { addMonthsIso } from "../../calculators/core/cashflow-math";
import type { RowColumn, RowValue, RowsField } from "../../calculators/core/types";

interface RowsEditorProps {
  field: RowsField;
  rows: RowValue[];
  idPrefix: string;
  error?: string;
  onChange: (rows: RowValue[]) => void;
}

const blankCell = (column: RowColumn): string | number | null => (column.type === "date" ? "" : column.default);
const blankRow = (columns: RowColumn[]): RowValue => Object.fromEntries(columns.map((c) => [c.key, blankCell(c)]));
const numberOf = (value: string | number | null | undefined): number => (typeof value === "number" && Number.isFinite(value) ? value : 0);
const addMonthLater = (iso: string): string => (/^\d{4}-\d{2}-\d{2}$/.test(iso) && new Date(`${iso}T00:00:00Z`).toISOString().startsWith(iso) ? addMonthsIso(iso, 1) : iso);
const copyOfLast = (columns: RowColumn[], last: RowValue): RowValue =>
  Object.fromEntries(columns.map((c) => [c.key, c.type === "date" ? addMonthLater(String(last[c.key] ?? "")) : last[c.key] ?? blankCell(c)]));
const trimmed = (n: number): string => String(Number(n.toFixed(2)));

function summaryOf(columns: RowColumn[], row: RowValue, totals: Map<string, number>): { label: string; date: string; figure: string } {
  const text = columns.find((c) => c.type === "text");
  const date = columns.find((c) => c.type === "date");
  const percent = columns.find((c) => c.type === "percent");
  const total = percent && totals.has(percent.key) ? totals.get(percent.key)! : undefined;
  return {
    label: text ? String(row[text.key] || "Untitled") : "",
    date: date ? monthYear(String(row[date.key] ?? "")) || "No date" : "",
    figure: percent ? `${trimmed(numberOf(row[percent.key]))}%${total === undefined ? "" : ` → ${trimmed(total)}%`}` : "",
  };
}

/** Generic repeating-rows input: one compact line per row, and the row being edited opens into full-size fields. */
export function RowsEditor({ field, rows, idPrefix, error, onChange }: RowsEditorProps) {
  const [openIndex, setOpenIndex] = useState<number | null>(null);
  const runningKeys = field.columns.filter((c) => c.type === "percent" && c.runningTotal).map((c) => c.key);
  const running = rows.map((_, i) => new Map(runningKeys.map((key) => [key, rows.slice(0, i + 1).reduce((sum, r) => sum + numberOf(r[key]), 0)])));

  const setCell = (index: number, key: string, value: string | number | null): void => onChange(rows.map((r, i) => (i === index ? { ...r, [key]: value } : r)));
  const remove = (index: number): void => {
    onChange(rows.filter((_, i) => i !== index));
    setOpenIndex(null);
  };
  const add = (): void => {
    const last = rows[rows.length - 1];
    onChange([...rows, field.addCopiesPrevious && last ? copyOfLast(field.columns, last) : blankRow(field.columns)]);
    if (!field.inline) setOpenIndex(rows.length);
  };

  const addButton =
    rows.length < field.maxRows ? (
      <button type="button" className="wsf-adv wsf-row-add" onClick={add}>
        {field.addLabel}
      </button>
    ) : null;
  const errorLine = error ? (
    <span className="wsf-error" role="alert">
      {error}
    </span>
  ) : null;

  if (field.inline) {
    return (
      <div className="wsf-field wsf-rows wsf-rows-inline">
        <span className="wsf-rows-title">{field.label}</span>
        {field.help ? <span className="wsf-help">{field.help}</span> : null}
        <ol className="wsf-rowlist">
          {rows.map((row, index) => (
            <li key={index} className="wsf-row wsf-row-card">
              <span className="wsf-row-n">{index + 1}</span>
              <div className="wsf-row-cells">
                {field.columns.map((column) => (
                  <InlineCell key={column.key} column={column} value={row[column.key]} index={index} id={`${idPrefix}-${index}-${column.key}`} onChange={(v) => setCell(index, column.key, v)} />
                ))}
              </div>
              <button type="button" className="wsf-row-delete" onClick={() => remove(index)}>
                Delete row {index + 1}
              </button>
            </li>
          ))}
        </ol>
        {addButton}
        {errorLine}
      </div>
    );
  }

  return (
    <div className="wsf-field wsf-rows">
      <span className="wsf-rows-title">{field.label}</span>
      {field.help ? <span className="wsf-help">{field.help}</span> : null}
      <ol className="wsf-rowlist">
        {rows.map((row, index) => {
          const summary = summaryOf(field.columns, row, running[index]);
          const open = openIndex === index;
          return (
            <li key={index} className={open ? "wsf-row open" : "wsf-row"}>
              <button type="button" className="wsf-row-head" aria-expanded={open} onClick={() => setOpenIndex(open ? null : index)}>
                <span className="wsf-row-n">{index + 1}</span>{" "}
                <span className="wsf-row-label">{summary.label}</span>{" "}
                <span className="wsf-row-date">{summary.date}</span>{" "}
                <span className="wsf-row-figure">{summary.figure}</span>
              </button>
              {open ? (
                <div className="wsf-row-body" role="group" aria-label={`Row ${index + 1}`}>
                  {field.columns.map((column) => {
                    const id = `${idPrefix}-${index}-${column.key}`;
                    const value = row[column.key];
                    return (
                      <div className="wsf-field" key={column.key}>
                        <label htmlFor={id}>{column.label}</label>
                        {column.type === "percent" ? (
                          <input id={id} type="number" inputMode="decimal" min={column.min} max={column.max} step={0.5} value={Number.isFinite(value as number) ? (value as number) : ""} onChange={(e) => setCell(index, column.key, e.target.value === "" ? Number.NaN : Number(e.target.value))} />
                        ) : (
                          <input id={id} type={column.type === "date" ? "date" : "text"} value={String(value ?? "")} onChange={(e) => setCell(index, column.key, e.target.value)} />
                        )}
                      </div>
                    );
                  })}
                  <button type="button" className="wsf-row-delete" onClick={() => remove(index)}>
                    Delete row {index + 1}
                  </button>
                </div>
              ) : null}
            </li>
          );
        })}
      </ol>
      {addButton}
      {errorLine}
    </div>
  );
}

const numberOrNull = (text: string): number | null => (text.trim() === "" ? null : Number(text));

/** One always-visible cell of an inline row. Every control is named "<column label>, row n". */
function InlineCell({ column, value, index, id, onChange }: { column: RowColumn; value: string | number | null | undefined; index: number; id: string; onChange: (v: string | number | null) => void }) {
  const name = `${column.label}, row ${index + 1}`;
  if (column.type === "choice") {
    return (
      <div className="wsf-field wsf-cell" role="radiogroup" aria-label={name}>
        <span className="wsf-cell-label">{column.label}</span>
        <div className="wsf-choice">
          {column.options.map((option) => (
            <label key={option.value} className={value === option.value ? "wsf-choice-opt on" : "wsf-choice-opt"}>
              <input type="radio" name={id} value={option.value} checked={value === option.value} onChange={() => onChange(option.value)} />
              <span>{option.label}</span>
            </label>
          ))}
        </div>
      </div>
    );
  }
  const numeric = column.type === "amount" || column.type === "quantity" || column.type === "percent";
  const shown = numeric ? (typeof value === "number" && Number.isFinite(value) ? String(value) : "") : String(value ?? "");
  return (
    <div className={column.type === "quantity" ? "wsf-field wsf-cell wsf-cell-has-unit" : "wsf-field wsf-cell"}>
      <label htmlFor={id}>{column.label}</label>
      <input
        id={id}
        aria-label={name}
        type={numeric ? "number" : column.type === "date" ? "date" : "text"}
        inputMode={numeric ? "decimal" : undefined}
        step={numeric ? "any" : undefined}
        min={numeric ? column.min : undefined}
        max={numeric ? column.max : undefined}
        value={shown}
        onChange={(e) => onChange(numeric ? numberOrNull(e.target.value) : e.target.value)}
      />
      {column.type === "quantity" ? <span className="wsf-cell-unit">{column.unit}</span> : null}
    </div>
  );
}
