import { useState } from "react";
import { MAX_INSTANCES, addInstance, createWorkspace, serializeWorkspace } from "../calculators/core/workspace";
import { catalogueByCategory, filterGroupsByQuery, listCatalogue } from "../lib/catalogue";
import { READY_MADE_COMPARISONS, readyMadeHref } from "../lib/ready-made-comparisons";
import { pathForView } from "../lib/seo-routes";
import { TAX_YEAR_CONTEXT } from "../lib/tax-year";

interface HomeGridProps {
  onOpen: (id: string) => void;
}

const WORKSPACE_VIEW = "workspace";
const MIN_TO_COMPARE = 2;

/** Landing page: the one calculator list. Each card opens its calculator; comparable ones can be ticked and compared. */
export function HomeGrid({ onOpen }: HomeGridProps) {
  const [picked, setPicked] = useState<string[]>([]);
  const [query, setQuery] = useState("");
  const toggle = (id: string) =>
    setPicked((cur) => (cur.includes(id) ? cur.filter((x) => x !== id) : cur.length < MAX_INSTANCES ? [...cur, id] : cur));

  const compare = () => {
    const state = picked.reduce(addInstance, createWorkspace());
    window.history.pushState({ view: WORKSPACE_VIEW }, "", `${pathForView(WORKSPACE_VIEW)}#w=${serializeWorkspace(state)}`);
    onOpen(WORKSPACE_VIEW);
  };

  const names = new Map(listCatalogue().map((e) => [e.id, e.name]));
  const pickedNames = picked.map((id) => names.get(id)).join(", ");
  const groups = filterGroupsByQuery(catalogueByCategory(), query);

  return (
    <section className="home">
      <h1 className="home-head">Compare any two money decisions</h1>
      <p className="home-sub">Open one calculator, or tick up to {MAX_INSTANCES} and see them side by side. Free, no sign-up.</p>
      <p className="tax-year-chip">{TAX_YEAR_CONTEXT}</p>

      <input
        type="search" className="home-search" placeholder="Search calculators, e.g. pension or EMI" aria-label="Search calculators"
        value={query} onChange={(ev) => setQuery(ev.target.value)} data-track="home-search" data-section="home-list"
      />
      {query.trim() === "" ? (
        <div className="home-group">
          <h2 className="home-cat">Ready-made comparisons</h2>
          <ul className="home-list">
            {READY_MADE_COMPARISONS.map((example) => (
              <li key={example.id} className="home-row">
                <a className="home-open" href={readyMadeHref(example)} data-track={`example-${example.id}`} data-section="home-list">
                  <span className="hr-ic" aria-hidden="true">⚖️</span>
                  <span className="hr-tx">
                    <strong>{example.title}</strong>
                    <small>{example.blurb}</small>
                    <span className="hr-go" aria-hidden="true">Open ›</span>
                  </span>
                </a>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
      {groups.length === 0 ? <p className="home-none">No calculator matches “{query.trim()}”. Try a shorter word.</p> : null}

      {groups.map(({ category, entries }) => (
        <div key={category} className="home-group">
          <h2 className="home-cat">{category}</h2>
          <ul className="home-list">
            {entries.map((e) => {
              const on = picked.includes(e.id);
              return (
                <li key={e.id} className={`home-row ${on ? "on" : ""}`}>
                  <button type="button" className="home-open" onClick={() => onOpen(e.id)} data-track={`open-${e.id}`} data-section="home-list">
                    <span className="hr-ic" aria-hidden="true">{e.icon}</span>
                    <span className="hr-tx">
                      <strong>{e.name}</strong>
                      <small>{e.blurb}</small>
                      <span className="hr-go" aria-hidden="true">Open ›</span>
                    </span>
                  </button>
                  {e.comparable ? (
                    <label className="home-tick" data-track={`compare-tick-${e.id}`} data-section="home-list">
                      <input
                        type="checkbox" checked={on} aria-label={`Compare ${e.name}`}
                        disabled={!on && picked.length >= MAX_INSTANCES} onChange={() => toggle(e.id)}
                      />
                      <span>Compare</span>
                    </label>
                  ) : (
                    <span className="home-notick">Not for compare</span>
                  )}
                </li>
              );
            })}
          </ul>
        </div>
      ))}

      {picked.length > 0 ? (
        <div className="home-bar" role="region" aria-label="Compare selection" aria-live="polite">
          <span>
            {picked.length} selected: {pickedNames}
            {picked.length < MIN_TO_COMPARE ? <small> · tick one more to compare</small> : null}
          </span>
          <button type="button" className="home-bar-go" disabled={picked.length < MIN_TO_COMPARE} onClick={compare} data-track="compare-continue" data-section="home-list">
            Compare ›
          </button>
        </div>
      ) : null}
    </section>
  );
}
