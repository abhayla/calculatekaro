import { ACTORS } from "../lib/car-finance";
import { scenarioKey, colorFor } from "../lib/scenario-model";

interface ScenarioSelectorProps {
  selected: ReadonlySet<string>;
  onToggle: (key: string, checked: boolean) => void;
  onClearAll: () => void;
}

/** The actor × mode checkbox tree (G1 "compare buyer types" section). */
export function ScenarioSelector({ selected, onToggle, onClearAll }: ScenarioSelectorProps) {
  return (
    <div className="selector" style={{ borderTop: 0, paddingTop: 0, marginTop: 0 }}>
      <div className="sel-top">
        <span className="section-label">Buyer types to compare</span>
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
  );
}
