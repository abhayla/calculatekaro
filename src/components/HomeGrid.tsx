import { CALCULATORS } from "../lib/calculators";
import { ComparePicker } from "./ComparePicker";

interface HomeGridProps {
  onOpen: (id: string) => void;
}

/** Landing page — a browsable grid of all calculators (G1 nav Option 3). */
export function HomeGrid({ onOpen }: HomeGridProps) {
  return (
    <section>
      <h1 className="home-head">All calculators</h1>
      <p className="home-sub">Pick a calculator. Each opens with a breadcrumb back to here.</p>
      <div className="home-grid">
        {CALCULATORS.map((c) => (
          <button
            key={c.id}
            className={`home-card ${c.live ? "live" : "soon"}`}
            disabled={!c.live}
            onClick={() => c.live && onOpen(c.id)}
          >
            <div className="hc-ic" aria-hidden="true">
              {c.icon}
            </div>
            <h3>{c.name}</h3>
            <p>{c.blurb}</p>
            <span className={`hc-stat ${c.live ? "live" : "soon"}`}>
              {c.live ? "LIVE" : "SOON"}
            </span>
          </button>
        ))}
      </div>
      <ComparePicker onOpen={onOpen} />
    </section>
  );
}
