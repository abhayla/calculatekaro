import { useState } from "react";
import { monthYear } from "../../lib/format";
import type { RowColumn, RowValue, RowsField } from "../../calculators/core/types";

interface RowsEditorProps {
  field: RowsField;
  rows: RowValue[];
  idPrefix: string;
  error?: string;
  onChange: (rows: RowValue[]) => void;
}

const blankCell = (column: RowColumn): string | number => (column.type === "date" ? "" : column.default);
const blankRow = (columns: RowColumn[]): RowValue => Object.fromEntries(columns.map((c) => [c.key, blankCell(c)]));
const numberOf = (value: string | number | undefined): number => (typeof value === "number" && Number.isFinite(value) ? value : 0);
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

  const setCell = (index: number, key: string, value: string | number): void => onChange(rows.map((r, i) => (i === index ? { ...r, [key]: value } : r)));
  const remove = (index: number): void => {
    onChange(rows.filter((_, i) => i !== index));
    setOpenIndex(null);
  };
  const add = (): void => {
    onChange([...rows, blankRow(field.columns)]);
    setOpenIndex(rows.length);
  };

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
      {rows.length < field.maxRows ? (
        <button type="button" className="wsf-adv wsf-row-add" onClick={add}>
          {field.addLabel}
        </button>
      ) : null}
      {error ? (
        <span className="wsf-error" role="alert">
          {error}
        </span>
      ) : null}
    </div>
  );
}
