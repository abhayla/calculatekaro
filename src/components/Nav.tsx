import { useState } from "react";
import { catalogueByCategory } from "../lib/catalogue";
import { TAX_YEAR_CONTEXT } from "../lib/tax-year";

interface NavProps {
  /** Currently open calculator id, or "home" for the landing list. */
  current: string;
  onNavigate: (id: string) => void;
}

/** CalculateKaro top shell: logo (→ home) + "Calculators ▾" menu, generated from the one catalogue. */
export function Nav({ current, onNavigate }: NavProps) {
  const [open, setOpen] = useState(false);

  const go = (id: string) => {
    setOpen(false);
    onNavigate(id);
  };

  return (
    <nav className="cknav">
      <button className="cklogo" onClick={() => go("home")} aria-label="CalculateKaro home">
        Calculate<b>Karo</b>
      </button>
      <button className="ckmenu-btn" aria-haspopup="true" aria-expanded={open} onClick={() => setOpen((v) => !v)}>
        Calculators ▾
      </button>
      <span className="ckctx">{TAX_YEAR_CONTEXT}</span>

      {open ? (
        <div className="ckmega" role="menu">
          {catalogueByCategory().map(({ category, entries }) => (
            <div key={category} style={{ display: "contents" }}>
              <div className="grp">{category}</div>
              {entries.map((c) => (
                <button key={c.id} className={current === c.id ? "on" : ""} onClick={() => go(c.id)} role="menuitem">
                  {c.icon} {c.name}
                </button>
              ))}
            </div>
          ))}
          <div className="grp">Compare</div>
          <button className={current === "workspace" ? "on" : ""} onClick={() => go("workspace")} role="menuitem">
            ⚖️ Compare side by side
          </button>
        </div>
      ) : null}
    </nav>
  );
}
