import { useState } from "react";
import { addMonthsIso } from "../core/cashflow-math";
import { inr } from "../../lib/format";
import type { CalculatorViewProps } from "../core/views";
import type { ApartmentRun } from "./engine";

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

interface Row { month: number; label: string; pay: number; rent: number; net: number }

function labelOf(iso: string): string {
  const [y, m] = iso.split("-").map(Number);
  return `${MONTHS[m - 1]} ${y}`;
}

/** Calendar-year rows that open into months: what you pay, the rent you get, and the net. */
export function ResultMonthly({ run, startDate, peers }: { run: ApartmentRun; startDate: string; peers: CalculatorViewProps["peers"] }) {
  const [open, setOpen] = useState<Set<number>>(new Set());
  const rows: Row[] = [];
  for (let m = 0; m <= run.exitMonth; m++) {
    rows.push({ month: m, label: labelOf(addMonthsIso(startDate, m)), pay: run.A.pay[m], rent: run.A.rec[m], net: run.A.net[m] });
  }
  const years = new Map<number, Row[]>();
  for (const r of rows) {
    const y = Number(r.label.slice(-4));
    years.set(y, [...(years.get(y) ?? []), r]);
  }
  const sum = (xs: Row[], k: "pay" | "rent" | "net"): number => xs.reduce((s, r) => s + r[k], 0);
  const toggle = (y: number): void => setOpen((prev) => {
    const next = new Set(prev);
    if (next.has(y)) next.delete(y);
    else next.add(y);
    return next;
  });
  return (
    <div className="apt-block" aria-label="Month by month">
      <h3>Month by month</h3>
      {peers.length > 0 && (
        <>
        <p className="apt-caption">If the same monthly money went elsewhere (an FD or SIP linked to this flat puts in and takes out what the flat does; unlinked ones keep their own amounts)</p>
        <div className="ws-scroll">
        <table className="ws-table apt-peers" aria-label="Where the same monthly money would go">
          <thead>
            <tr><th scope="col">Option</th><th scope="col">Put in</th><th scope="col">Taken out</th><th scope="col">Value at the end</th></tr>
          </thead>
          <tbody>
            {peers.map((p) => (
              <tr key={p.name}>
                <th scope="row">{p.name}</th>
                <td>{inr(-p.result.cashflows.filter((c) => c.amount < 0).reduce((t, c) => t + c.amount, 0))}</td>
                <td>{inr(p.result.cashflows.filter((c) => c.amount > 0).reduce((t, c) => t + c.amount, 0))}</td>
                <td>{inr(p.result.summary.finalValue)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        </div>
        </>
      )}
      <div className="ws-scroll ws-cf-scroll">
        <table className="ws-table" aria-label="Monthly money in and out">
          <thead>
            <tr><th scope="col">Period</th><th scope="col">You pay</th><th scope="col">Rent you get</th><th scope="col">Net (minus = out of your pocket)</th></tr>
          </thead>
          <tbody>
            {[...years.entries()].flatMap(([y, ms]) => [
              <tr key={y} className="apt-year">
                <th scope="row">
                  <button type="button" aria-expanded={open.has(y)} aria-label={`${open.has(y) ? "Hide" : "Show"} months of ${y}`} onClick={() => toggle(y)}>{open.has(y) ? "−" : "+"}</button> {y}
                </th>
                <td>{inr(sum(ms, "pay"))}</td><td>{inr(sum(ms, "rent"))}</td><td className={sum(ms, "net") < 0 ? "apt-neg" : ""}>{inr(sum(ms, "net"))}</td>
              </tr>,
              ...(open.has(y) ? ms.map((r) => (
                <tr key={`${y}-${r.month}`} className="apt-month">
                  <th scope="row">{r.label}</th>
                  <td>{inr(r.pay)}</td><td>{inr(r.rent)}</td><td className={r.net < 0 ? "apt-neg" : ""}>{inr(r.net)}</td>
                </tr>
              )) : []),
            ])}
          </tbody>
        </table>
      </div>
    </div>
  );
}
