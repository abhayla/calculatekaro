import { useState } from "react";
import { listCalculators } from "../calculators/core/registry";
import { MAX_INSTANCES, addInstance, createWorkspace, serializeWorkspace } from "../calculators/core/workspace";
import { pathForView } from "../lib/seo-routes";

interface ComparePickerProps {
  onOpen: (id: string) => void;
}

/** Home-screen picker: tick any registered calculators, Continue opens the Workspace with them added. */
export function ComparePicker({ onOpen }: ComparePickerProps) {
  const [picked, setPicked] = useState<string[]>([]);
  const toggle = (id: string) =>
    setPicked((cur) => (cur.includes(id) ? cur.filter((x) => x !== id) : cur.length < MAX_INSTANCES ? [...cur, id] : cur));

  const proceed = () => {
    const state = picked.reduce(addInstance, createWorkspace());
    window.history.pushState({ view: "workspace" }, "", `${pathForView("workspace")}#w=${serializeWorkspace(state)}`);
    onOpen("workspace");
  };

  return (
    <section className="cp" aria-label="Compare calculators">
      <h2 className="home-head">Compare side by side</h2>
      <p className="home-sub">Tick the calculators you want, then continue. Enter shared details once and see them compared on one page.</p>
      <div className="cp-list">
        {listCalculators().map((c) => (
          <label key={c.manifest.id} className={`cp-item ${picked.includes(c.manifest.id) ? "on" : ""}`}>
            <input type="checkbox" checked={picked.includes(c.manifest.id)} onChange={() => toggle(c.manifest.id)} />
            <span aria-hidden="true">{c.manifest.icon}</span>
            <span>
              <strong>{c.manifest.name}</strong>
              <small>{c.manifest.blurb}</small>
            </span>
          </label>
        ))}
      </div>
      <button type="button" className="cp-go" disabled={picked.length === 0} onClick={proceed}>
        Continue{picked.length > 0 ? ` with ${picked.length}` : ""}
      </button>
    </section>
  );
}
