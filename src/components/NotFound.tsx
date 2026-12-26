import { useEffect } from "react";
import { listCatalogue } from "../lib/catalogue";
import { pathForView } from "../lib/seo-routes";

const ROBOTS_NOINDEX = "noindex";
const POPULAR_CALCULATOR_IDS = ["sip", "fd", "home-loan", "salary"];
const COMPARE_VIEW = "workspace";

/** Shown for a URL that matches no route (nginx serves it as dist/404.html with status 404); asks search engines not to index it. */
export function NotFound() {
  useEffect(() => {
    const meta = document.head.querySelector<HTMLMetaElement>('meta[name="robots"]');
    const previous = meta?.content;
    const el = meta ?? document.head.appendChild(Object.assign(document.createElement("meta"), { name: "robots" }));
    el.content = ROBOTS_NOINDEX;
    return () => {
      if (previous === undefined) el.remove();
      else el.content = previous;
    };
  }, []);

  const catalogue = listCatalogue();
  const popular = POPULAR_CALCULATOR_IDS.flatMap((id) => catalogue.find((e) => e.id === id) ?? []);

  return (
    <section className="home">
      <h1 className="home-head">Page not found</h1>
      <p className="home-sub">We could not find that address. It may have been mistyped or moved. Try one of these instead.</p>
      <a className="home-bar-go not-found-go" href="/" data-track="not-found-all" data-section="not-found">
        See all calculators
      </a>
      <section className="home-group" aria-labelledby="not-found-popular">
        <h2 className="home-cat" id="not-found-popular">Popular calculators</h2>
        <ul className="home-list">
          {popular.map((e) => (
            <li key={e.id} className="home-row">
              <a className="home-open" href={pathForView(e.id)} data-track={`not-found-${e.id}`} data-section="not-found">
                <span className="hr-ic" aria-hidden="true">{e.icon}</span>
                <span className="hr-tx">
                  <strong>{e.name}</strong>
                  <small>{e.blurb}</small>
                  <span className="hr-go" aria-hidden="true">Open ›</span>
                </span>
              </a>
            </li>
          ))}
          <li className="home-row">
            <a className="home-open" href={pathForView(COMPARE_VIEW)} data-track="not-found-compare" data-section="not-found">
              <span className="hr-ic" aria-hidden="true">⚖️</span>
              <span className="hr-tx">
                <strong>Compare investments</strong>
                <small>Put any calculators side by side</small>
                <span className="hr-go" aria-hidden="true">Open ›</span>
              </span>
            </a>
          </li>
        </ul>
      </section>
    </section>
  );
}
