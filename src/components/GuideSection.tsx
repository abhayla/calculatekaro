import { routeForView } from "../lib/seo-routes";

/** The page's reader guide (worked example, rules, sources), from the calculator's `seo.json`. Sits below the calculator and its answer. */
export function GuideSection({ view }: { view: string }) {
  const article = routeForView(view).article;
  if (!article) return null;
  return (
    <section className="guide" aria-label="About this calculator" data-testid="guide">
      {article.sections.map((s) => (
        <div key={s.heading}>
          <h2>{s.heading}</h2>
          {s.paragraphs.map((p) => <p key={p}>{p}</p>)}
        </div>
      ))}
      <h2>Sources</h2>
      <p className="guide-asof">Rates and rules checked on {article.asOf}.</p>
      <ul>
        {article.sources.map((x) => <li key={x.url}><a href={x.url} target="_blank" rel="noopener noreferrer">{x.text}</a></li>)}
      </ul>
    </section>
  );
}
