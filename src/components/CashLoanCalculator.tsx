import { useMemo, useState } from "react";
import {
  computeCashVsLoan,
  corpusByYear,
  breakEvenReturn,
  compareActors,
  resolveActor,
  gainTaxPct,
  RETURN_DEFAULT,
  CASH_LOAN_ACTORS,
  DEFAULT_INPUTS,
  type Inputs,
  type AssetClass,
  type CorpusYear,
} from "../lib/cash-vs-loan";
import { inr, inrShort } from "../lib/format";

/** Which buyer types are compared by default — mirrors calc-1's initial selection. */
const DEFAULT_ACTORS = ["sal", "se", "co"];

/** One-line note describing an actor's cash-vs-loan levers, for the picker. */
function actorNote(id: string, slabPct: number): string {
  const def = CASH_LOAN_ACTORS.find((a) => a.id === id)!;
  if (!def.applicable) return "employer owns it — not applicable";
  const rate = def.rate === "slab" ? slabPct : def.rate;
  return def.interestDeductible
    ? `interest deductible · gains @ ${rate}%`
    : `no interest set-off · gains @ ${rate}%`;
}

interface CashLoanCalculatorProps {
  onNavigate: (view: string) => void;
}

const ASSET_LABEL: Record<AssetClass, string> = {
  equity: "Equity",
  debt: "Debt fund",
  fd: "Fixed deposit",
};

/** Chart geometry — ported verbatim from CumulativeChart.tsx (calc-1). */
const W = 760;
const H = 250;
const PAD_L = 58;
const PAD_R = 14;
const PAD_T = 14;
const PAD_B = 28;

const CASH_COLOR = "#7b78e8"; // var(--indigo)
const LOAN_COLOR = "#54c79f"; // var(--emerald)

/**
 * Cash vs Loan (calculator #3) — opportunity-cost comparator.
 *
 * Races the two ways the SAME total money can be deployed while ending up owning
 * the SAME asset: pay cash and invest the EMI-sized SIP, vs pay the down-payment,
 * invest the freed lump, and service the loan. The winner is the larger after-tax
 * investment corpus. Self-contained like CtcCalculator.tsx — EVERY rupee figure
 * comes from the pure engine in ../lib/cash-vs-loan.ts (computeCashVsLoan /
 * corpusByYear / breakEvenReturn); this component contains no financial math.
 */
export function CashLoanCalculator({ onNavigate }: CashLoanCalculatorProps) {
  const [inp, setInp] = useState<Inputs>(DEFAULT_INPUTS);
  const [selectedActors, setSelectedActors] = useState<Set<string>>(new Set(DEFAULT_ACTORS));
  // The buyer whose detail (corpus chart + year table) is shown. Defaults to salaried,
  // so the headline reproduces the v1 result until the user focuses another buyer.
  const [focusId, setFocusId] = useState<string>("sal");

  // Per-buyer ranked comparison (loan-favouring first; CTC/non-applicable last).
  const comparisons = useMemo(
    () => compareActors(inp, CASH_LOAN_ACTORS.filter((a) => selectedActors.has(a.id)).map((a) => a.id)),
    [inp, selectedActors],
  );

  // The focused actor drives the single-actor detail below the ranking.
  const focusActor = useMemo(() => {
    const def = CASH_LOAN_ACTORS.find((a) => a.id === focusId) ?? CASH_LOAN_ACTORS[0];
    return resolveActor(def, inp.slabPct);
  }, [focusId, inp.slabPct]);

  const r = useMemo(() => computeCashVsLoan(inp, focusActor), [inp, focusActor]);
  const years = useMemo(() => corpusByYear(inp, focusActor), [inp, focusActor]);
  const be = useMemo(() => breakEvenReturn(inp, focusActor), [inp, focusActor]);

  const set = <K extends keyof Inputs>(key: K, value: Inputs[K]) =>
    setInp((prev) => ({ ...prev, [key]: value }));

  const toggleActor = (id: string, on: boolean) =>
    setSelectedActors((prev) => {
      const next = new Set(prev);
      if (on) next.add(id);
      else next.delete(id);
      return next;
    });

  // Switching asset class pre-fills the expected-return default for that class.
  const pickAsset = (cls: AssetClass) =>
    setInp((prev) => ({ ...prev, assetClass: cls, expectedReturnPct: RETURN_DEFAULT[cls] }));

  const loanWins = r.winner === "loan";
  const nYears = r.tenureYears;
  const taxLabel = gainTaxPct(inp.assetClass, inp.slabPct);

  return (
    <div className="cash-loan">
      <nav className="crumb" aria-label="Breadcrumb">
        <button onClick={() => onNavigate("home")}>Calculators</button> › Cash vs Loan
      </nav>

      <header className="topbar">
        <div className="brand">
          <div className="logo" aria-hidden="true">
            💸
          </div>
          <div>
            <h1>Cash vs Loan</h1>
            <p>Pay cash, or take a loan and keep your cash invested? · India FY 2025-26</p>
          </div>
        </div>
        <span className="live">
          <span className="dot" aria-hidden="true"></span> Live
        </span>
      </header>

      <p className="intro">
        For a large purchase, are you <b>wealthier paying cash, or taking a loan and keeping your cash invested?</b>{" "}
        Both paths deploy the <b>same total money</b> and end up owning the <b>same asset</b>, so we race the two
        resulting <b>investment corpuses</b> after tax. This is the opportunity-cost decision.
      </p>

      <main id="main">
        {/* 1. INPUTS */}
        <div className="sec-head">
          <span className="sec-num" aria-hidden="true">
            1
          </span>
          <div>
            <h2>Your purchase &amp; loan</h2>
            <p>We derive the gain-tax from the asset class — you never type a tax %.</p>
          </div>
        </div>
        <section className="card pad" aria-label="Your purchase and loan">
          <div className="frow">
            <div className="field">
              <label htmlFor="cl-label">Purchase (optional label)</label>
              <div className="input-wrap">
                <input
                  id="cl-label"
                  type="text"
                  aria-label="Purchase label"
                  placeholder="e.g. Car, home renovation"
                  value={inp.label}
                  onChange={(e) => set("label", e.target.value)}
                />
              </div>
            </div>
            <div className="field">
              <label htmlFor="cl-price">Price</label>
              <div className="input-wrap">
                <span className="sym" aria-hidden="true">
                  ₹
                </span>
                <input
                  id="cl-price"
                  className="num"
                  type="text"
                  inputMode="numeric"
                  aria-label="Price"
                  value={inp.price === 0 ? "" : inp.price.toLocaleString("en-IN")}
                  onChange={(e) => {
                    const n = parseInt(e.target.value.replace(/[^0-9]/g, ""), 10);
                    set("price", Number.isNaN(n) ? 0 : n);
                  }}
                />
                <span className="suffix">total</span>
              </div>
            </div>
          </div>

          <div className="frow" style={{ marginTop: "16px" }}>
            <div className="field">
              <label htmlFor="cl-down">Down-payment</label>
              <div className="input-wrap">
                <input
                  id="cl-down"
                  className="num"
                  type="text"
                  inputMode="numeric"
                  aria-label="Down-payment percent"
                  value={inp.downPct === 0 ? "" : inp.downPct}
                  onChange={(e) => {
                    let n = parseInt(e.target.value.replace(/[^0-9]/g, ""), 10);
                    if (Number.isNaN(n)) n = 0;
                    set("downPct", Math.min(100, n));
                  }}
                />
                <span className="suffix">% of price</span>
              </div>
            </div>
            <div className="field">
              <label htmlFor="cl-rate">Loan rate</label>
              <div className="input-wrap">
                <input
                  id="cl-rate"
                  className="num"
                  type="text"
                  inputMode="decimal"
                  aria-label="Loan rate percent per year"
                  value={inp.loanRatePct === 0 ? "" : inp.loanRatePct}
                  onChange={(e) => {
                    const v = e.target.value.replace(/[^0-9.]/g, "");
                    const n = parseFloat(v);
                    set("loanRatePct", Number.isNaN(n) ? 0 : n);
                  }}
                />
                <span className="suffix">% p.a.</span>
              </div>
            </div>
            <div className="field">
              <label htmlFor="cl-tenure">Tenure</label>
              <div className="input-wrap">
                <input
                  id="cl-tenure"
                  className="num"
                  type="text"
                  inputMode="numeric"
                  aria-label="Tenure years"
                  value={inp.tenureYears === 0 ? "" : inp.tenureYears}
                  onChange={(e) => {
                    let n = parseInt(e.target.value.replace(/[^0-9]/g, ""), 10);
                    if (Number.isNaN(n)) n = 0;
                    set("tenureYears", Math.min(30, n));
                  }}
                />
                <span className="suffix">years</span>
              </div>
            </div>
          </div>

          <div style={{ marginTop: "18px" }}>
            <label
              style={{ display: "block", fontSize: "12.5px", fontWeight: 600, color: "var(--ink-soft)", marginBottom: "8px" }}
            >
              Where would the freed cash be invested?
            </label>
            <div className="seg" role="group" aria-label="Asset class">
              {(["equity", "debt", "fd"] as AssetClass[]).map((cls) => (
                <button key={cls} aria-pressed={inp.assetClass === cls} onClick={() => pickAsset(cls)}>
                  {ASSET_LABEL[cls]}
                </button>
              ))}
            </div>
          </div>

          <div className="frow" style={{ marginTop: "16px" }}>
            <div className="field">
              <label htmlFor="cl-return">Expected return</label>
              <div className="input-wrap">
                <input
                  id="cl-return"
                  className="num"
                  type="text"
                  inputMode="decimal"
                  aria-label="Expected return percent per year"
                  value={inp.expectedReturnPct === 0 ? "" : inp.expectedReturnPct}
                  onChange={(e) => {
                    const v = e.target.value.replace(/[^0-9.]/g, "");
                    const n = parseFloat(v);
                    set("expectedReturnPct", Number.isNaN(n) ? 0 : n);
                  }}
                />
                <span className="suffix">% p.a.</span>
              </div>
              <div className="smallnote" style={{ marginTop: "6px" }}>
                Default {RETURN_DEFAULT[inp.assetClass]}% for {ASSET_LABEL[inp.assetClass].toLowerCase()} — editable.
              </div>
            </div>
            <div className="field">
              <label htmlFor="cl-slab">Income-tax slab</label>
              <div className="input-wrap">
                <input
                  id="cl-slab"
                  className="num"
                  type="text"
                  inputMode="numeric"
                  aria-label="Income-tax slab percent"
                  value={inp.slabPct === 0 ? "" : inp.slabPct}
                  onChange={(e) => {
                    let n = parseInt(e.target.value.replace(/[^0-9]/g, ""), 10);
                    if (Number.isNaN(n)) n = 0;
                    set("slabPct", Math.min(50, n));
                  }}
                />
                <span className="suffix">%</span>
              </div>
              <div className="smallnote" style={{ marginTop: "6px" }}>
                Gain-tax applied: <b>{taxLabel}%</b>{" "}
                {inp.assetClass === "equity" ? "(LTCG, ₹1.25L exempt)" : "(at your slab)"}.
              </div>
            </div>
          </div>
        </section>

        {/* 2. BUYERS TO COMPARE */}
        <div className="sec-head">
          <span className="sec-num" aria-hidden="true">
            2
          </span>
          <div>
            <h2>Which buyers to compare?</h2>
            <p>The same decision has a different answer per buyer — interest set-off &amp; tax rate differ.</p>
          </div>
        </div>
        <section className="card pad" aria-label="Buyers to compare">
          <div className="apick" role="group" aria-label="Buyer types" data-testid="actor-picker">
            {CASH_LOAN_ACTORS.map((a) => {
              const on = selectedActors.has(a.id);
              return (
                <label key={a.id} className={`achk ${on ? "on" : ""}`} data-key={a.id}>
                  <input
                    type="checkbox"
                    checked={on}
                    aria-label={a.name}
                    onChange={(e) => toggleActor(a.id, e.target.checked)}
                  />
                  <span className="aname">{a.name}</span>
                  <span className="anote">{actorNote(a.id, inp.slabPct)}</span>
                </label>
              );
            })}
          </div>
        </section>

        {/* 3. PER-BUYER VERDICT */}
        <div className="sec-head">
          <span className="sec-num" aria-hidden="true">
            3
          </span>
          <div>
            <h2>Verdict by buyer</h2>
            <p>Ranked by how much the loan wins by. Tap a buyer to see its detail below.</p>
          </div>
        </div>
        <section className="card pad" aria-label="Verdict by buyer">
          <div className="ranklist" data-testid="rank-list">
            {comparisons.map((c) => {
              if (!c.applicable || !c.result) {
                return (
                  <div key={c.actor.id} className="rrow na" data-testid={`verdict-${c.actor.id}`}>
                    <span className="rname">{c.actor.name}</span>
                    <span className="rna">employer owns it — no cash-vs-loan choice</span>
                  </div>
                );
              }
              const wins = c.result.winner === "loan";
              const focused = c.actor.id === focusId;
              return (
                <button
                  key={c.actor.id}
                  type="button"
                  className={`rrow ${focused ? "focused" : ""}`}
                  data-testid={`verdict-${c.actor.id}`}
                  aria-pressed={focused}
                  onClick={() => setFocusId(c.actor.id)}
                >
                  <span className="rname">{c.actor.name}</span>
                  <span className={`rbadge ${wins ? "loan" : "cash"}`}>{wins ? "Take the loan" : "Pay cash"}</span>
                  <span className={`rdelta ${wins ? "pos" : "neg"}`}>
                    {wins ? "+" : "−"}
                    {inr(Math.abs(c.result.deltaAfterTax))}
                  </span>
                  <span className="rbe">{Number.isFinite(c.breakEven) ? `${c.breakEven.toFixed(1)}% break-even` : "—"}</span>
                </button>
              );
            })}
          </div>
          <p className="smallnote">
            The interest tax shield makes the loan win by a wide margin for buyers who can set the interest off against
            income (company, LLP, business) — and not at all for salaried or presumptive buyers. That spread is the point.
          </p>
        </section>

        {/* 4. FOCUSED VERDICT DETAIL */}
        <div className="sec-head">
          <span className="sec-num" aria-hidden="true">
            4
          </span>
          <div>
            <h2>Detail: {focusActor.name}</h2>
            <p>Whichever after-tax corpus is larger for this buyer, after {nYears} years.</p>
          </div>
        </div>
        <section className="card pad" aria-label="The verdict" data-testid="verdict">
          <div className="verdict">
            <span className={`vbadge ${loanWins ? "loan" : "cash"}`} data-testid="verdict-badge">
              {loanWins ? "Take the loan" : "Pay cash"}
            </span>
            <span className="vdelta" data-testid="verdict-delta">
              {inr(Math.abs(r.deltaAfterTax))}
            </span>
          </div>
          <p className="vsub" aria-live="polite">
            Taking the loan and investing your cash leaves you{" "}
            <b>
              {inr(Math.abs(r.deltaAfterTax))} {loanWins ? "richer" : "poorer"}
            </b>{" "}
            after {nYears} years — about{" "}
            <b>{Math.abs(r.deltaPctOfPrice).toFixed(1)}% of the price</b>.{" "}
            {Number.isFinite(be)
              ? loanWins
                ? `Your expected return clears the ${be.toFixed(1)}% break-even, so keeping the lump invested wins.`
                : `Your expected return is below the ${be.toFixed(1)}% break-even, so paying cash wins.`
              : loanWins
                ? "Keeping the lump invested wins here."
                : "Paying cash wins here."}
          </p>

          <div className="kpis" data-testid="kpis">
            <div className={`kpi ${!loanWins ? "win" : ""}`}>
              <div className="kl">Cash path corpus</div>
              <div className="kv" data-testid="corpus-cash">
                {inr(r.corpusCashNet)}
              </div>
              <div className="ks">after-tax · invests the EMI as a SIP</div>
            </div>
            <div className={`kpi ${loanWins ? "win" : ""}`}>
              <div className="kl">Loan path corpus</div>
              <div className="kv" data-testid="corpus-loan">
                {inr(r.corpusLoanNet)}
              </div>
              <div className="ks">after-tax · invests the freed lump</div>
            </div>
            <div className="kpi">
              <div className="kl">Total loan interest</div>
              <div className="kv">{inr(r.totalInterest)}</div>
              <div className="ks">EMI {inr(r.emi)}/mo over the tenure</div>
            </div>
            <div className="kpi">
              <div className="kl">Break-even return</div>
              <div className="kv" data-testid="breakeven">
                {Number.isFinite(be) ? `${be.toFixed(1)}%` : "—"}
              </div>
              <div className="ks">the return at which both paths tie</div>
            </div>
          </div>
          <p className="smallnote">
            Both people start with the full price in cash and end owning the same asset, so the asset value cancels — the
            only thing that differs is the investment corpus each is left with. The break-even return is the standout
            number: above it, the loan wins; below it, cash wins.
          </p>
        </section>

        {/* 5. CHART */}
        <div className="sec-head">
          <span className="sec-num" aria-hidden="true">
            5
          </span>
          <div>
            <h2>Corpus over time</h2>
            <p>After-tax corpus of each path for {focusActor.name}, year by year.</p>
          </div>
        </div>
        <section className="card pad" aria-label="Corpus over time">
          <div className="chart-legend">
            <span>
              <i style={{ background: CASH_COLOR }} /> Cash path (SIP)
            </span>
            <span>
              <i style={{ background: LOAN_COLOR }} /> Loan path (lump)
            </span>
          </div>
          <CorpusChart rows={years} />
        </section>

        {/* 6. YEAR TABLE */}
        <div className="sec-head">
          <span className="sec-num" aria-hidden="true">
            6
          </span>
          <div>
            <h2>Year by year</h2>
            <p>After-tax corpus and the running lead.</p>
          </div>
        </div>
        <section className="card pad" aria-label="Year by year">
          <div className="table-scroll" tabIndex={0} role="region" aria-label="Year-by-year corpus table (scrollable)">
            <table className="yt" data-testid="year-table">
              <thead>
                <tr>
                  <th scope="col">Year</th>
                  <th scope="col">Cash corpus</th>
                  <th scope="col">Loan corpus</th>
                  <th scope="col">Loan lead</th>
                </tr>
              </thead>
              <tbody>
                {years.map((row) => (
                  <tr key={row.year}>
                    <td>{row.year}y</td>
                    <td>{inrShort(row.cash)}</td>
                    <td>{inrShort(row.loan)}</td>
                    <td className={row.delta >= 0 ? "pos" : "neg"}>
                      {row.delta >= 0 ? "+" : "−"}
                      {inrShort(Math.abs(row.delta))}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </main>

      <footer className="foot" data-testid="cl-foot">
        🔒 Planning-grade estimates for India FY 2025-26. Opportunity-cost model only (no home-loan tax breaks,
        prepayment, or inflation). Not tax advice — verify with a CA before deciding.
      </footer>
    </div>
  );
}

/** Two-polyline corpus-over-time chart (cash vs loan). Geometry ported from calc-1. */
function CorpusChart({ rows }: { rows: CorpusYear[] }) {
  const horizon = rows.length;
  const xs = Math.max(1, horizon - 1);

  const all: number[] = [0];
  for (const row of rows) {
    all.push(row.cash, row.loan);
  }
  const lo = Math.min(...all);
  const hi = Math.max(...all);
  const span = Math.max(1, hi - lo);

  const X = (y: number): number => PAD_L + ((y - 1) / xs) * (W - PAD_L - PAD_R);
  const Y = (v: number): number => PAD_T + (1 - (v - lo) / span) * (H - PAD_T - PAD_B);

  const gridlines = [0, 1, 2, 3, 4].map((i) => {
    const v = lo + (span * i) / 4;
    const yy = Y(v);
    return (
      <g key={`g${i}`}>
        <line x1={PAD_L} y1={yy} x2={W - PAD_R} y2={yy} stroke="#ece9fb" />
        <text x={PAD_L - 8} y={yy + 4} textAnchor="end" fontSize="10" fill="#9c98bd">
          {inrShort(v)}
        </text>
      </g>
    );
  });

  const xlabels = rows.map((row) => (
    <text key={`x${row.year}`} x={X(row.year)} y={H - 8} textAnchor="middle" fontSize="10" fill="#9c98bd">
      {row.year}y
    </text>
  ));

  const polyline = (accessor: (row: CorpusYear) => number, color: string, key: string) => {
    const pts = rows.map((row) => `${X(row.year)},${Y(accessor(row))}`);
    const last = pts[pts.length - 1].split(",");
    return (
      <g key={key}>
        <polyline points={pts.join(" ")} fill="none" stroke={color} strokeWidth="2.5" strokeLinejoin="round" />
        <circle cx={last[0]} cy={last[1]} r="3.5" fill={color} />
      </g>
    );
  };

  return (
    <svg
      className="line-svg"
      width="100%"
      height="250"
      viewBox="0 0 760 250"
      preserveAspectRatio="xMidYMid meet"
      role="img"
      aria-label="Cash vs loan after-tax corpus over time"
    >
      {gridlines}
      {xlabels}
      {polyline((row) => row.cash, CASH_COLOR, "cash")}
      {polyline((row) => row.loan, LOAN_COLOR, "loan")}
    </svg>
  );
}
