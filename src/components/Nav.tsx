import { useState } from "react";
import { CALCULATORS, CATEGORY_ORDER } from "../lib/calculators";
import { TAX_YEAR_CONTEXT } from "../lib/tax-year";

interface NavProps {
  /** Currently open calculator id, or "home" for the landing grid. */
  current: string;
  onNavigate: (id: string) => void;
}

/** CalculateKaro top shell: logo (→ home) + "Calculators ▾" mega-dropdown. */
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
      <button
        className="ckmenu-btn"
        aria-haspopup="true"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
      >
        Calculators ▾
      </button>
      <span className="ckctx">{TAX_YEAR_CONTEXT}</span>

      {open ? (
        <div className="ckmega" role="menu">
          {CATEGORY_ORDER.map((cat) => (
            <div key={cat} style={{ display: "contents" }}>
              <div className="grp">{cat}</div>
              {CALCULATORS.filter((c) => c.category === cat).map((c) => (
                <button
                  key={c.id}
                  className={`${current === c.id ? "on" : ""} ${c.live ? "" : "soon"}`}
                  disabled={!c.live}
                  onClick={() => c.live && go(c.id)}
                  role="menuitem"
                >
                  {c.icon} {c.name}
                  {c.live ? "" : " · soon"}
                </button>
              ))}
            </div>
          ))}
        </div>
      ) : null}
    </nav>
  );
}
