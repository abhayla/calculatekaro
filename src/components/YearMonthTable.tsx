import { useEffect, useMemo, useRef, useState } from "react";
import { inr, inrShort } from "../lib/format";
import { groupByYear, type MonthRow, type YearMonthColumn } from "../lib/year-month-table";

interface Props {
  ariaLabel: string;
  columns: YearMonthColumn[];
  months: MonthRow[];
  /** Columns whose negative figures are shown in red (money going out). */
  negativeColumns?: string[];
  /** Accessible name of a year's open/close button. */
  toggleLabel?: (year: number, open: boolean) => string;
}

const defaultToggleLabel = (year: number): string => `Months of ${year}`;

/** Prerendered pages are client-rendered (createRoot, no hydration), so a phone swapping to short figures on its first render is not a mismatch. */
const PHONE_QUERY = "(max-width: 720px)";

/** True on a phone-width screen, where figures are shown in lakh/crore form so three columns fit; always false where matchMedia is missing (tests). */
function useCompactMoney(): boolean {
  const [compact, setCompact] = useState(() => typeof window !== "undefined" && typeof window.matchMedia === "function" && window.matchMedia(PHONE_QUERY).matches);
  useEffect(() => {
    if (typeof window.matchMedia !== "function") return;
    const query = window.matchMedia(PHONE_QUERY);
    const update = () => setCompact(query.matches);
    query.addEventListener("change", update);
    return () => query.removeEventListener("change", update);
  }, []);
  return compact;
}

/** Tells a phone visitor, in words, when the table is wider than its card and can be swiped sideways. */
function useOverflows(deps: unknown[]): [React.RefObject<HTMLDivElement | null>, boolean] {
  const ref = useRef<HTMLDivElement>(null);
  const [overflows, setOverflows] = useState(false);
  useEffect(() => {
    const box = ref.current;
    if (!box) return;
    const measure = () => setOverflows(box.scrollWidth > box.clientWidth + 1);
    measure();
    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(measure);
    observer.observe(box);
    return () => observer.disconnect();
  }, deps);
  return [ref, overflows];
}

/** The one table for anything that runs over time: a row per calendar year, each opening into its months. */
export function YearMonthTable({ ariaLabel, columns, months, negativeColumns = [], toggleLabel = defaultToggleLabel }: Props) {
  const [open, setOpen] = useState<Set<number>>(new Set());
  const years = useMemo(() => groupByYear(months, columns), [months, columns]);
  const toggle = (year: number): void => setOpen((prev) => {
    const next = new Set(prev);
    if (next.has(year)) next.delete(year);
    else next.add(year);
    return next;
  });
  const compact = useCompactMoney();
  const money = compact ? inrShort : inr;
  const [scrollRef, overflows] = useOverflows([compact, open, columns.length, months]);
  const cell = (key: string, value: number | undefined) => (
    <td key={key} className={value !== undefined && value < 0 && negativeColumns.includes(key) ? "apt-neg" : undefined}>{value === undefined ? "—" : money(value)}</td>
  );

  return (
    <>
    {overflows ? <p className="ws-swipe">Swipe the table sideways to see every column.</p> : null}
    <div className="ws-scroll ws-scroll--fade ws-cf-scroll" ref={scrollRef}>
      <table className="ws-table" aria-label={ariaLabel}>
        <thead>
          <tr>
            <th scope="col">Period</th>
            {columns.map((c) => <th scope="col" key={c.key}>{c.label}</th>)}
          </tr>
        </thead>
        <tbody>
          {years.flatMap((group) => [
            <tr key={group.year} className="rv-year">
              <th scope="row">
                <button type="button" aria-expanded={open.has(group.year)} aria-label={toggleLabel(group.year, open.has(group.year))} onClick={() => toggle(group.year)}><span aria-hidden="true">{open.has(group.year) ? "−" : "+"}</span> <span>{group.year}</span></button>
              </th>
              {columns.map((c) => cell(c.key, group.values[c.key]))}
            </tr>,
            ...(open.has(group.year) ? group.months.map((m) => (
              <tr key={`${group.year}-${m.id}`} className="rv-month">
                <th scope="row">{m.label}{m.note ? ` · ${m.note}` : ""}</th>
                {columns.map((c) => cell(c.key, m.values[c.key]))}
              </tr>
            )) : []),
          ])}
        </tbody>
      </table>
    </div>
    </>
  );
}
