import { useMemo, useRef, useState, type ReactNode } from "react";
import {
  compareTwo,
  RETURN_DEFAULT,
  CASH_LOAN_ACTORS,
  DEFAULT_INPUTS,
  type Inputs,
  type AssetClass,
  type ActorResult,
} from "../lib/cash-vs-loan";
import { inr, inrShort } from "../lib/format";
import { TAX_YEAR_LABEL } from "../lib/tax-year";

interface CashLoanCalculatorProps {
  onNavigate: (view: string) => void;
}

const ASSET_LABEL: Record<AssetClass, string> = { equity: "Equity", debt: "Debt", fd: "FD" };

/** Fixed per-slot data-viz colours (mockup G: Buyer A coral, Buyer B cobalt). */
const A_COLOR = "#e07a6b";
const B_COLOR = "#2f5fe0";

/** Is this actor's rate slab-based (editable) rather than a fixed entity rate? */
function isSlabBased(id: string): boolean {
  return CASH_LOAN_ACTORS.find((a) => a.id === id)?.rate === "slab";
}

/** The three derived income-tax "DNA" chips shown under/above a buyer. */
function dnaChips(res: ActorResult, assetClass: AssetClass): { text: string; tone?: "yes" | "no" }[] {
  const { actor } = res;
  const deduct = actor.interestDeductible
    ? { text: "interest deductible", tone: "yes" as const }
    : actor.id === "trust"
      ? { text: "exempt · 0%", tone: "no" as const }
      : { text: "no interest set-off", tone: "no" as const };
  const rate = isSlabBased(actor.id)
    ? { text: `slab ${res.slabPct}%` }
    : actor.id === "trust"
      ? { text: "0% exempt" }
      : actor.id === "co"
        ? { text: "corp 25.17%" }
        : { text: `${actor.incomeRatePct}% auto` };
  const gains =
    assetClass === "equity"
      ? { text: "LTCG 12.5%" }
      : actor.id === "trust"
        ? { text: "gains untaxed" }
        : { text: `gains @ ${actor.incomeRatePct}%` };
  return [deduct, rate, gains];
}

/**
 * Cash vs Loan (calculator #3) — v3 FINAL, ported from mockup-G-final.html.
 *
 * "I need ₹L for a purchase — pay cash, or take a ₹L loan and keep my ₹L invested?"
 * Both paths deploy the same money and own the same asset, so the winner is the
 * larger after-tax investment corpus. Compared for TWO mutually-exclusive buyers
 * side by side: the same decision flips answer per buyer because interest
 * deductibility + the tax rate differ. Self-contained like CtcCalculator.tsx —
 * EVERY rupee figure comes from the pure engine (compareTwo → computeCashVsLoan /
 * breakEvenReturn); this component contains no financial math, only display
 * arithmetic (bar heights, waterfall deltas) on engine outputs.
 */
export function CashLoanCalculator({ onNavigate }: CashLoanCalculatorProps) {
  const [inp, setInp] = useState<Inputs>(DEFAULT_INPUTS);
  const [buyerA, setBuyerA] = useState("sal");
  const [buyerB, setBuyerB] = useState("co");
  const [slabA, setSlabA] = useState(30);
  const [slabB, setSlabB] = useState(30);

  // Shared, fixed-position tooltip (ported from mockup G's body-level tip so the
  // table's horizontal scroll can never clip it).
  const [tip, setTip] = useState<{ content: ReactNode; left: number; top: number } | null>(null);
  const showTip = (el: HTMLElement, content: ReactNode) => {
    const r = el.getBoundingClientRect();
    const left = Math.max(150, Math.min(r.left + r.width / 2, window.innerWidth - 150));
    setTip({ content, left, top: r.top });
  };
  const hideTip = () => setTip(null);

  const { a, b } = useMemo(
    () => compareTwo(inp, buyerA, buyerB, slabA, slabB),
    [inp, buyerA, buyerB, slabA, slabB],
  );

  const set = <K extends keyof Inputs>(key: K, value: Inputs[K]) =>
    setInp((prev) => ({ ...prev, [key]: value }));

  const pickAsset = (cls: AssetClass) =>
    setInp((prev) => ({ ...prev, assetClass: cls, expectedReturnPct: RETURN_DEFAULT[cls] }));

  // A ≠ B: picking a buyer that the other slot already holds bumps the other off it.
  const bumpOther = (picked: string, other: string, setOther: (v: string) => void) => {
    if (picked === other) {
      const alt = CASH_LOAN_ACTORS.find((x) => x.id !== picked)!.id;
      setOther(alt);
    }
  };
  const onPickA = (v: string) => {
    setBuyerA(v);
    bumpOther(v, buyerB, setBuyerB);
  };
  const onPickB = (v: string) => {
    setBuyerB(v);
    bumpOther(v, buyerA, setBuyerA);
  };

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
            <p>Take a loan and keep your cash invested, or pay cash? · India {TAX_YEAR_LABEL}</p>
          </div>
        </div>
        <span className="live">
          <span className="dot" aria-hidden="true"></span> Live
        </span>
      </header>

      <p className="intro">
        You have the cash for a big purchase. Are you <b>wealthier taking a ₹{(inp.loanAmount / 1e5).toFixed(0)}L
        loan and keeping the cash invested</b>, or paying cash outright? Both end up owning the same asset — so we
        race the two after-tax corpuses, for <b>two buyers side by side</b>, and keep <b>every step of the math one
        hover away</b>. The answer can <b>flip between them</b>, purely because of the interest tax-shield.
      </p>

      <main id="main">
        {/* 1. YOUR LOAN */}
        <div className="sec-head">
          <span className="sec-num" aria-hidden="true">
            1
          </span>
          <div>
            <h2>Your loan</h2>
            <p>Generic inputs that apply to everyone. Each buyer’s income-tax rate lives in its own column below.</p>
          </div>
        </div>
        <section className="card pad" aria-label="Your loan">
          <div className="grid-in">
            <div className="field hero-field">
              <label htmlFor="cl-amt">
                Loan amount <span className="hint">= cash kept invested</span>
              </label>
              <div className="input-wrap">
                <span className="sym" aria-hidden="true">
                  ₹
                </span>
                <input
                  id="cl-amt"
                  className="num"
                  type="text"
                  inputMode="numeric"
                  aria-label="Loan amount"
                  value={inp.loanAmount === 0 ? "" : inp.loanAmount.toLocaleString("en-IN")}
                  onChange={(e) => {
                    const n = parseInt(e.target.value.replace(/[^0-9]/g, ""), 10);
                    set("loanAmount", Number.isNaN(n) ? 0 : n);
                  }}
                />
                <span className="suffix">borrowed</span>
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
                  aria-label="Loan rate"
                  value={inp.loanRatePct === 0 ? "" : inp.loanRatePct}
                  onChange={(e) => {
                    const n = parseFloat(e.target.value.replace(/[^0-9.]/g, ""));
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
                  aria-label="Tenure"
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

          <div className="grid-in2">
            <div className="field">
              <label>Where the cash is invested</label>
              <div className="seg" role="group" aria-label="Asset class">
                {(["equity", "debt", "fd"] as AssetClass[]).map((cls) => (
                  <button key={cls} aria-pressed={inp.assetClass === cls} onClick={() => pickAsset(cls)}>
                    {ASSET_LABEL[cls]}
                  </button>
                ))}
              </div>
            </div>
            <div className="field">
              <label htmlFor="cl-return">Expected return</label>
              <div className="input-wrap">
                <input
                  id="cl-return"
                  className="num"
                  type="text"
                  inputMode="decimal"
                  aria-label="Expected return"
                  value={inp.expectedReturnPct === 0 ? "" : inp.expectedReturnPct}
                  onChange={(e) => {
                    const n = parseFloat(e.target.value.replace(/[^0-9.]/g, ""));
                    set("expectedReturnPct", Number.isNaN(n) ? 0 : n);
                  }}
                />
                <span className="suffix">% p.a.</span>
              </div>
              <div className="smallnote">
                {inp.assetClass === "equity" ? (
                  <>
                    At <b>{inp.expectedReturnPct}%</b> the verdict can sit on the knife-edge — where the tax-shield
                    decides.
                  </>
                ) : (
                  <>
                    Default <b>{RETURN_DEFAULT[inp.assetClass]}%</b> for {ASSET_LABEL[inp.assetClass].toLowerCase()} —
                    editable.
                  </>
                )}
              </div>
            </div>
          </div>

          <div className="override-note">
            <span aria-hidden="true">🔧</span>
            <span>
              No income-tax slab here — <b>it moved into each buyer’s column</b>. A slab-based buyer (salaried,
              self-employed) sets its own slab; a company / LLP / trust rate is <b>derived automatically</b>, never
              typed.
            </span>
          </div>
        </section>

        {/* 2. COMPARE TWO BUYERS */}
        <div className="sec-head">
          <span className="sec-num" aria-hidden="true">
            2
          </span>
          <div>
            <h2>Compare two buyers</h2>
            <p>Pick exactly two — the same decision has a different answer for each.</p>
          </div>
        </div>
        <section className="card pad" aria-label="Compare two buyers">
          <div className="slots">
            <BuyerSlot
              slot="A"
              tone="BUYER A"
              color={A_COLOR}
              value={buyerA}
              disabledValue={buyerB}
              onPick={onPickA}
              res={a}
              assetClass={inp.assetClass}
            />
            <BuyerSlot
              slot="B"
              tone="BUYER B"
              color={B_COLOR}
              value={buyerB}
              disabledValue={buyerA}
              onPick={onPickB}
              res={b}
              assetClass={inp.assetClass}
            />
          </div>
          <div className="slotnote">
            <span aria-hidden="true">⚖️</span>
            <span>
              <b>Exactly two buyers</b> — A vs B, and they must differ (a buyer can’t race itself, so the one you pick
              here is greyed out in the other).
            </span>
          </div>
        </section>

        {/* 3. THE 4-COLUMN COMPARISON GRID */}
        <div className="sec-head">
          <span className="sec-num" aria-hidden="true">
            3
          </span>
          <div>
            <h2>Cash vs Loan — both buyers, with the math one hover away</h2>
            <p>
              Read each buyer’s two columns against each other. Hover the <b>ⓘ glyph</b> (or tap it) to reveal the full
              derivation — an audit trail, not a black box.
            </p>
          </div>
        </div>
        <section className="card pad" aria-label="Four-column cash vs loan comparison">
          <div className="table-scroll" tabIndex={0} role="region" aria-label="Cash vs loan comparison grid (scrollable)">
            <ComparisonGrid
              a={a}
              b={b}
              inp={inp}
              slabA={slabA}
              slabB={slabB}
              setSlabA={setSlabA}
              setSlabB={setSlabB}
              onShow={showTip}
              onHide={hideTip}
            />
          </div>
          <p className="scrollhint">↔ Scroll the grid sideways to see both buyers’ cash &amp; loan columns.</p>
          <BottomCallout a={a} b={b} />
        </section>

        {/* 4. WHO WINS, AND WHY */}
        <div className="sec-head">
          <span className="sec-num" aria-hidden="true">
            4
          </span>
          <div>
            <h2>Who wins — and why</h2>
            <p>The after-tax finish line for all four paths, then the bridge that explains the winning loan.</p>
          </div>
        </div>
        <section className="card pad" aria-label="Who wins and why">
          <div className="viz-block">
            <div className="viz-h">
              <span className="n">A</span>Who wins — after-tax corpus at {a.result.tenureYears} years
            </div>
            <div className="viz-sub">
              One bar per path. The <b>winner in each buyer pair is solid</b>; the runner-up is faded. Exact value sits
              on every bar.
            </div>
            <div className="chart-legend">
              <span style={{ color: A_COLOR }}>
                <i style={{ background: A_COLOR }} /> {a.actor.name}
              </span>
              <span style={{ color: B_COLOR }}>
                <i style={{ background: B_COLOR }} /> {b.actor.name}
              </span>
              <span style={{ color: "#8a93a8" }}>
                <i className="faint" style={{ color: "#8a93a8" }} /> faded = loses to its pair
              </span>
            </div>
            <GroupedBars a={a} b={b} />
          </div>

          <Waterfall wf={pickWaterfall(a, b)} />
        </section>

        {/* 5. THE BOTTOM LINE */}
        <div className="sec-head">
          <span className="sec-num" aria-hidden="true">
            5
          </span>
          <div>
            <h2>The bottom line</h2>
            <p>Who should take the loan, and why.</p>
          </div>
        </div>
        <section aria-label="The bottom line">
          <BottomLine a={a} b={b} />
        </section>
      </main>

      <footer className="foot" data-testid="cl-foot">
        🔒 Planning-grade estimates for India {TAX_YEAR_LABEL}. Opportunity-cost model only (no home-loan tax breaks,
        prepayment, or inflation); SIP invested start-of-month. Not tax advice — verify with a CA before deciding.
      </footer>

      {tip && (
        <div
          className="ck-tip"
          role="tooltip"
          style={{ left: tip.left, top: tip.top, display: "block" }}
        >
          {tip.content}
        </div>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ §2 slot */

function BuyerSlot({
  slot,
  tone,
  color,
  value,
  disabledValue,
  onPick,
  res,
  assetClass,
}: {
  slot: string;
  tone: string;
  color: string;
  value: string;
  disabledValue: string;
  onPick: (v: string) => void;
  res: ActorResult;
  assetClass: AssetClass;
}) {
  return (
    <div className="slot" style={{ ["--dot" as string]: color }}>
      <div className="slbl">
        <span className="sw" />
        Buyer {slot} <span className="tone">{tone}</span>
      </div>
      <select aria-label={`Buyer ${slot}`} value={value} onChange={(e) => onPick(e.target.value)}>
        {CASH_LOAN_ACTORS.map((act) => (
          <option key={act.id} value={act.id} disabled={act.id === disabledValue}>
            {act.name}
          </option>
        ))}
      </select>
      <div className="dna2">
        {dnaChips(res, assetClass).map((c, i) => (
          <span key={i} className={`d ${c.tone ?? ""}`}>
            {c.text}
          </span>
        ))}
      </div>
    </div>
  );
}

/* ------------------------------------------------------- tooltip info cell */

function InfoCell({
  value,
  sub,
  pos,
  dash,
  tip,
  onShow,
  onHide,
}: {
  value: ReactNode;
  sub?: string;
  pos?: boolean;
  dash?: boolean;
  tip: ReactNode;
  onShow: (el: HTMLElement, content: ReactNode) => void;
  onHide: () => void;
}) {
  const ref = useRef<HTMLSpanElement>(null);
  const show = () => ref.current && onShow(ref.current, tip);
  return (
    <span
      className={`hasinfo ${pos ? "pos-val" : ""}`}
      ref={ref}
      onMouseEnter={show}
      onMouseLeave={onHide}
      onFocus={show}
      onBlur={onHide}
    >
      <span className={`mval ${dash ? "dash" : ""}`}>{value}</span>
      <button className="iglyph" type="button" aria-label="Show calculation" onClick={show}>
        i
      </button>
      {sub && <span className="subtxt">{sub}</span>}
    </span>
  );
}

const Dash = () => <span className="dash">—</span>;

/* ------------------------------------------------------ §3 comparison grid */

function ComparisonGrid({
  a,
  b,
  inp,
  slabA,
  slabB,
  setSlabA,
  setSlabB,
  onShow,
  onHide,
}: {
  a: ActorResult;
  b: ActorResult;
  inp: Inputs;
  slabA: number;
  slabB: number;
  setSlabA: (n: number) => void;
  setSlabB: (n: number) => void;
  onShow: (el: HTMLElement, content: ReactNode) => void;
  onHide: () => void;
}) {
  const tip = { onShow, onHide };
  return (
    <table className="cmp">
      <colgroup>
        <col className="c-lbl" />
        <col className="c-data" />
        <col className="c-data" />
        <col className="c-data" />
        <col className="c-data" />
      </colgroup>
      <thead>
        <tr>
          <th className="c-lbl" rowSpan={2}>
            Buyer →<br />
            Path ↓
          </th>
          <BuyerHead res={a} color={A_COLOR} tag="BUYER A" slab={slabA} setSlab={setSlabA} winCash={a.result.winner === "cash"} sep={false} assetClass={inp.assetClass} />
          <BuyerHead res={b} color={B_COLOR} tag="BUYER B" slab={slabB} setSlab={setSlabB} winCash={b.result.winner === "cash"} sep assetClass={inp.assetClass} />
        </tr>
        <tr className="subhead">
          <SubHead label="Pay cash" win={a.result.winner === "cash"} sep={false} />
          <SubHead label="Take loan" win={a.result.winner === "loan"} sep={false} />
          <SubHead label="Pay cash" win={b.result.winner === "cash"} sep />
          <SubHead label="Take loan" win={b.result.winner === "loan"} sep={false} />
        </tr>
      </thead>
      <tbody>
        <tr className="grp">
          <td colSpan={5}>Setup (same {inrShort(a.result.loanAmount)} either way)</td>
        </tr>
        <GridRow label="Amount deployed" a={a} b={b}
          cell={() => <span className="num">{inrShort(a.result.loanAmount)}</span>} />

        <tr>
          <td className="c-lbl">
            You invest
            <small>the cash you free up, and how it grows over the {a.result.tenureYears}-year tenure</small>
          </td>
          {[a, b].map((res, bi) =>
            (["cash", "loan"] as const).map((path) => {
              const r = res.result;
              const win = r.winner === path;
              const key = `${bi}-${path}`;
              const cls = colCls(win, bi, path);
              return (
                <td key={key} className={cls}>
                  {path === "cash" ? (
                    <InfoCell
                      {...tip}
                      value="EMI as SIP"
                      sub={`${inr(r.emi)}/mo`}
                      tip={
                        <>
                          <span className="cap">You invest · cash path</span>
                          <b>{inr(r.emi)}/mo × {r.months}</b> → grows to <b>{inrShort(r.corpusCashGross)}</b> at{" "}
                          {inp.expectedReturnPct}% over {r.tenureYears} yrs
                        </>
                      }
                    />
                  ) : (
                    <InfoCell
                      {...tip}
                      value={`${inrShort(r.loanAmount)} lump`}
                      sub="kept invested"
                      tip={
                        <>
                          <span className="cap">You invest · loan path</span>
                          <b>{inr(r.loanAmount)} lump</b> → grows to <b>{inrShort(r.corpusLoanNoShieldGross)}</b> at{" "}
                          {inp.expectedReturnPct}% over {r.tenureYears} yrs
                        </>
                      }
                    />
                  )}
                </td>
              );
            }),
          )}
        </tr>

        <tr className="grp">
          <td colSpan={5}>Loan mechanics</td>
        </tr>
        <tr>
          <td className="c-lbl">
            Total loan interest<small>reducing balance, {inp.loanRatePct}% · {a.result.tenureYears}y</small>
          </td>
          {[a, b].map((res, bi) =>
            (["cash", "loan"] as const).map((path) => {
              const r = res.result;
              const cls = colCls(r.winner === path, bi, path);
              return (
                <td key={`int-${bi}-${path}`} className={cls}>
                  {path === "cash" ? (
                    <Dash />
                  ) : (
                    <InfoCell
                      {...tip}
                      value={inrShort(r.totalInterest)}
                      tip={
                        <>
                          <span className="cap">Total loan interest</span>
                          EMI <b>{inr(r.emi)} × {r.months}</b> = {inrShort(r.emi * r.months)}
                          <br />− <b>{inr(r.loanAmount)}</b> principal = <b>{inrShort(r.totalInterest)}</b>
                        </>
                      }
                    />
                  )}
                </td>
              );
            }),
          )}
        </tr>
        <tr>
          <td className="c-lbl">
            Interest tax-shield<small>interest set off × tax rate, reinvested</small>
          </td>
          {[a, b].map((res, bi) =>
            (["cash", "loan"] as const).map((path) => {
              const r = res.result;
              const cls = colCls(r.winner === path, bi, path);
              if (path === "cash") return <td key={`sh-${bi}`} className={cls}><Dash /></td>;
              return (
                <td key={`sh-${bi}-loan`} className={cls}>
                  {r.interestDeductible ? (
                    <InfoCell
                      {...tip}
                      pos
                      value={`+${inrShort(r.interestShieldCorpus)}`}
                      tip={
                        <>
                          <span className="cap">Interest tax-shield</span>
                          <b>{inrShort(r.totalInterest)}</b> interest <b>× {r.incomeRatePct}%</b> ={" "}
                          {inrShort(r.shieldRefundTotal)},<br />reinvested → <span className="g">{inrShort(r.interestShieldCorpus)}</span>
                        </>
                      }
                    />
                  ) : (
                    <InfoCell
                      {...tip}
                      dash
                      value="— none"
                      tip={
                        <>
                          <span className="cap">Interest tax-shield</span>
                          <b>{res.actor.name}</b> can’t set off loan interest against income — no shield
                        </>
                      }
                    />
                  )}
                </td>
              );
            }),
          )}
        </tr>

        <tr className="grp">
          <td colSpan={5}>
            After-tax corpus after {a.result.tenureYears} years
            {inp.assetClass === "equity" ? " — equity gains @12.5% LTCG, ₹1.25L exempt" : " — gains at the buyer’s rate"}
          </td>
        </tr>
        <tr>
          <td className="c-lbl">
            Corpus you keep<small>asset value cancels — both own it; this is invested-grown minus gains-tax</small>
          </td>
          {[a, b].map((res, bi) =>
            (["cash", "loan"] as const).map((path) => {
              const r = res.result;
              const win = r.winner === path;
              const cls = `${colCls(win, bi, path)} num`;
              const net = path === "cash" ? r.corpusCashNet : r.corpusLoanNet;
              const gross = path === "cash" ? r.corpusCashGross : r.corpusLoanNoShieldGross;
              const tax = path === "cash" ? r.taxCash : r.taxLoan;
              return (
                <td key={`cp-${bi}-${path}`} className={cls}>
                  <InfoCell
                    {...tip}
                    value={inrShort(net)}
                    tip={
                      <>
                        <span className="cap">Corpus you keep · {path} path</span>
                        grown <b>{inrShort(gross)}</b>
                        {path === "loan" && r.interestShieldCorpus > 0 && (
                          <span className="g"> + {inrShort(r.interestShieldCorpus)} shield</span>
                        )}
                        <br />− <b>{inrShort(tax)}</b> {inp.assetClass === "equity" ? "LTCG" : "tax"} ={" "}
                        <b>{inrShort(net)}</b>
                      </>
                    }
                  />
                </td>
              );
            }),
          )}
        </tr>

        <tr className="grp">
          <td colSpan={5}>Verdict — within each buyer</td>
        </tr>
        <tr>
          <td className="c-lbl">Which path wins</td>
          {[a, b].map((res, bi) =>
            (["cash", "loan"] as const).map((path) => {
              const win = res.result.winner === path;
              const cls = colCls(win, bi, path);
              const slot = bi === 0 ? "a" : "b";
              return (
                <td key={`v-${bi}-${path}`} className={cls}>
                  {win ? (
                    <span className={`vbadge ${path}`} data-testid={`verdict-${slot}`}>
                      ✓ {path === "loan" ? "Take loan" : "Pay cash"}
                    </span>
                  ) : (
                    <span className="vbadge lose">{path === "loan" ? "Loan" : "Cash"}</span>
                  )}
                </td>
              );
            }),
          )}
        </tr>
        <tr className="delta">
          <td className="c-lbl">Winning path gains</td>
          {[a, b].map((res, bi) =>
            (["cash", "loan"] as const).map((path) => {
              const r = res.result;
              const win = r.winner === path;
              const cls = colCls(win, bi, path);
              const slot = bi === 0 ? "a" : "b";
              const hi = Math.max(r.corpusCashNet, r.corpusLoanNet);
              const loVal = Math.min(r.corpusCashNet, r.corpusLoanNet);
              return (
                <td key={`d-${bi}-${path}`} className={cls}>
                  {win ? (
                    <>
                      <span className="pos" data-testid={`delta-${slot}`}>
                        +{inrShort(Math.abs(r.deltaAfterTax))}
                      </span>
                      <span className="bey">
                        {inrShort(hi)} − {inrShort(loVal)} · break-even{" "}
                        {Number.isFinite(res.breakEven) ? `${res.breakEven.toFixed(1)}%` : "—"}
                      </span>
                    </>
                  ) : (
                    <Dash />
                  )}
                </td>
              );
            }),
          )}
        </tr>
      </tbody>
    </table>
  );
}

/** Column class: winner highlight + the A|B separator on buyer B's first (cash) column. */
function colCls(win: boolean, buyerIndex: number, path: "cash" | "loan"): string {
  const sep = buyerIndex === 1 && path === "cash" ? "bsep" : "";
  return `${win ? "wincol" : ""} ${sep}`.trim();
}

function BuyerHead({
  res,
  color,
  tag,
  slab,
  setSlab,
  winCash,
  sep,
  assetClass,
}: {
  res: ActorResult;
  color: string;
  tag: string;
  slab: number;
  setSlab: (n: number) => void;
  winCash: boolean;
  sep: boolean;
  assetClass: AssetClass;
}) {
  const slabActor = isSlabBased(res.actor.id);
  return (
    <th className={`buyerhead ${sep ? "bsep" : ""} ${winCash ? "wincol" : ""}`} colSpan={2} style={{ ["--dot" as string]: color }}>
      <div className="btop">
        <span className="nm">
          <span className="sw" />
          {res.actor.name} <span className="slot-tag">{tag}</span>
        </span>
        <div className="dna">
          {dnaChips(res, assetClass).map((c, i) => (
            <span key={i} className={`d ${c.tone ?? ""}`}>
              {c.text}
            </span>
          ))}
        </div>
        <div className="ainput">
          {slabActor ? (
            <>
              <span className="k">Slab</span>
              <span className="ov num">
                <input
                  className="slabin num"
                  type="text"
                  inputMode="numeric"
                  aria-label={`${tag} income-tax slab`}
                  value={slab === 0 ? "" : slab}
                  onChange={(e) => {
                    let n = parseInt(e.target.value.replace(/[^0-9]/g, ""), 10);
                    if (Number.isNaN(n)) n = 0;
                    setSlab(Math.min(50, n));
                  }}
                />
                <span className="u">%</span>
              </span>
            </>
          ) : (
            <>
              <span className="k">Rate</span>
              <span className="auto">
                <span className="lk">🔒 auto</span> {res.actor.incomeRatePct}
                <span className="u">%</span>
              </span>
            </>
          )}
        </div>
      </div>
    </th>
  );
}

function SubHead({ label, win, sep }: { label: string; win: boolean; sep: boolean }) {
  return (
    <th className={`${win ? "wincol" : ""} ${sep ? "bsep" : ""}`.trim()}>
      <span className="sh">
        {win && <span className="bestflag">★ WINS</span>}
        {label}
      </span>
    </th>
  );
}

/** Simple full-width cell row (Amount deployed): same value in all 4 columns. */
function GridRow({ label, a, b, cell }: { label: string; a: ActorResult; b: ActorResult; cell: () => ReactNode }) {
  return (
    <tr>
      <td className="c-lbl">{label}</td>
      {[a, b].map((res, bi) =>
        (["cash", "loan"] as const).map((path) => (
          <td key={`${bi}-${path}`} className={colCls(res.result.winner === path, bi, path)}>
            {cell()}
          </td>
        )),
      )}
    </tr>
  );
}

/* --------------------------------------------------------- §3 insight callout */

function BottomCallout({ a, b }: { a: ActorResult; b: ActorResult }) {
  const flip = a.result.winner !== b.result.winner;
  return (
    <div className="callout">
      <span className="em">
        Same {inrShort(a.result.loanAmount)} loan, same {a.result.tenureYears}-year horizon
        {flip ? " — opposite verdicts." : "."}
      </span>{" "}
      For <b>{a.actor.name}</b>, {a.result.winner === "loan" ? "the loan" : "cash"} wins by{" "}
      <b>+{inrShort(Math.abs(a.result.deltaAfterTax))}</b>. For <b>{b.actor.name}</b>,{" "}
      {b.result.winner === "loan" ? "the loan" : "cash"} wins by{" "}
      <b>+{inrShort(Math.abs(b.result.deltaAfterTax))}</b>. The buyer’s tax status — whether the interest is deductible —
      is the entire difference between the two loan columns.
    </div>
  );
}

/* --------------------------------------------------------- §4a grouped bars */

function GroupedBars({ a, b }: { a: ActorResult; b: ActorResult }) {
  const bars = [
    { val: a.result.corpusCashNet, label: "Cash", color: A_COLOR, win: a.result.winner === "cash", group: 0 },
    { val: a.result.corpusLoanNet, label: "Loan", color: A_COLOR, win: a.result.winner === "loan", group: 0 },
    { val: b.result.corpusCashNet, label: "Cash", color: B_COLOR, win: b.result.winner === "cash", group: 1 },
    { val: b.result.corpusLoanNet, label: "Loan", color: B_COLOR, win: b.result.winner === "loan", group: 1 },
  ];
  const vals = bars.map((x) => x.val);
  const { min, max } = niceDomain(Math.min(...vals), Math.max(...vals));
  const baseY = 250;
  const topY = 40;
  const yFor = (v: number) => baseY - ((v - min) / (max - min)) * (baseY - topY);
  const xs = [120, 210, 430, 520];
  const ticks = 5;

  return (
    <svg className="viz-svg" viewBox="0 0 760 315" preserveAspectRatio="xMidYMid meet" role="img"
      aria-label={`Grouped bar chart. ${a.actor.name}: ${a.result.winner} wins. ${b.actor.name}: ${b.result.winner} wins.`}>
      <g stroke="#edeff4" strokeWidth="1">
        {Array.from({ length: ticks + 1 }, (_, i) => {
          const y = topY + ((baseY - topY) * i) / ticks;
          return <line key={i} x1="60" y1={y} x2="740" y2={y} />;
        })}
      </g>
      <line x1="60" y1={baseY} x2="740" y2={baseY} stroke="#e2e5ee" strokeWidth="1.5" />
      <g fill="#8a93a8" fontSize="10.5" textAnchor="end">
        {Array.from({ length: ticks + 1 }, (_, i) => {
          const v = max - ((max - min) * i) / ticks;
          const y = topY + ((baseY - topY) * i) / ticks;
          return (
            <text key={i} x="52" y={y + 4}>
              {inrShort(v)}
            </text>
          );
        })}
      </g>
      {bars.map((bar, i) => {
        const y = yFor(bar.val);
        const x = xs[i];
        return (
          <g key={i}>
            <rect
              x={x}
              y={y}
              width="78"
              height={baseY - y}
              rx="4"
              fill={bar.color}
              fillOpacity={bar.win ? 1 : 0.28}
              stroke={bar.win ? "none" : bar.color}
              strokeWidth={bar.win ? 0 : 1.5}
            />
            <text x={x + 39} y={y - 8} fontSize="13" fontWeight="800" textAnchor="middle" fill="#0f1729">
              {inrShort(bar.val)}
            </text>
            {bar.win && (
              <text x={x + 39} y={y - 23} fontSize="10" fontWeight="900" textAnchor="middle" fill="#1f9d63">
                ★ WINS
              </text>
            )}
            <text x={x + 39} y={baseY + 16} fontSize="10.5" fontWeight="700" textAnchor="middle" fill="#48526a">
              {bar.label}
            </text>
          </g>
        );
      })}
      <g textAnchor="middle">
        <text x={165} y={289} fontSize="12.5" fontWeight="800" fill={A_COLOR}>{a.actor.name}</text>
        <text x={165} y={305} fontSize="10.5" fontWeight="700" fill="#8a93a8">
          {a.result.winner} wins by {inrShort(Math.abs(a.result.deltaAfterTax))}
        </text>
        <text x={475} y={289} fontSize="12.5" fontWeight="800" fill={B_COLOR}>{b.actor.name}</text>
        <text x={475} y={305} fontSize="10.5" fontWeight="700" fill="#8a93a8">
          {b.result.winner} wins by {inrShort(Math.abs(b.result.deltaAfterTax))}
        </text>
      </g>
    </svg>
  );
}

/* ---------------------------------------------------------- §4b waterfall */

/** The bridge is most instructive for a deductible buyer whose loan wins; prefer B. */
function pickWaterfall(a: ActorResult, b: ActorResult): ActorResult {
  const cand = [b, a].filter((r) => r.result.interestDeductible);
  const winning = cand.find((r) => r.result.winner === "loan");
  if (winning) return winning;
  if (cand.length) return cand.sort((x, y) => y.result.interestShieldCorpus - x.result.interestShieldCorpus)[0];
  return b;
}

function Waterfall({ wf }: { wf: ActorResult }) {
  const r = wf.result;
  const start = r.corpusCashNet;
  const shield = r.corpusLoanNet - r.corpusLoanNoShieldNet; // after-tax value the shield adds
  const timing = r.corpusLoanNoShieldNet - r.corpusCashNet; // lump-vs-SIP timing, net
  const end = r.corpusLoanNet;
  const r1 = start + shield;

  const allVals = [start, r1, end, start + shield + timing];
  const { min, max } = niceDomain(Math.min(...allVals), Math.max(...allVals));
  const baseY = 235;
  const topY = 45;
  const yFor = (v: number) => baseY - ((v - min) / (max - min)) * (baseY - topY);
  const ticks = 4;
  const xs = [70, 230, 390, 550];
  const w = 92;

  const shieldTop = yFor(Math.max(start, r1));
  const shieldH = Math.abs(yFor(r1) - yFor(start));
  const timingTop = yFor(Math.max(r1, end));
  const timingH = Math.abs(yFor(end) - yFor(r1));

  return (
    <div className="viz-block">
      <div className="viz-h">
        <span className="n">B</span>Why {wf.actor.name}’s loan {wf.result.winner === "loan" ? "wins" : "compares"} — the bridge
      </div>
      <div className="viz-sub">
        Start from what {wf.actor.name} would keep by <b>paying cash</b> ({inrShort(start)}), add the{" "}
        <b>interest tax-shield</b> ({inrShort(shield)}), adjust for <b>lump-vs-SIP timing</b> ({inrShort(timing)}), and
        you land on its <b>loan</b> result ({inrShort(end)}).
      </div>
      <svg className="viz-svg" viewBox="0 0 760 300" preserveAspectRatio="xMidYMid meet" role="img"
        aria-label={`Waterfall: cash ${inrShort(start)}, shield ${inrShort(shield)}, timing ${inrShort(timing)}, loan ${inrShort(end)}.`}>
        <g stroke="#edeff4" strokeWidth="1">
          {Array.from({ length: ticks + 1 }, (_, i) => {
            const y = topY + ((baseY - topY) * i) / ticks;
            return <line key={i} x1="60" y1={y} x2="740" y2={y} />;
          })}
        </g>
        <line x1="60" y1={baseY} x2="740" y2={baseY} stroke="#e2e5ee" strokeWidth="1.5" />
        <g fill="#8a93a8" fontSize="10.5" textAnchor="end">
          {Array.from({ length: ticks + 1 }, (_, i) => {
            const v = max - ((max - min) * i) / ticks;
            const y = topY + ((baseY - topY) * i) / ticks;
            return <text key={i} x="52" y={y + 4}>{inrShort(v)}</text>;
          })}
        </g>
        <g stroke="#9aa2b4" strokeWidth="1.4" strokeDasharray="3 3">
          <line x1={xs[0] + w} y1={yFor(start)} x2={xs[1]} y2={yFor(start)} />
          <line x1={xs[1] + w} y1={yFor(r1)} x2={xs[2]} y2={yFor(r1)} />
          <line x1={xs[2] + w} y1={yFor(end)} x2={xs[3]} y2={yFor(end)} />
        </g>
        {/* bar 1: cash (full) */}
        <rect x={xs[0]} y={yFor(start)} width={w} height={baseY - yFor(start)} rx="4" fill={B_COLOR} />
        {/* bar 2: shield (floating, green) */}
        <rect x={xs[1]} y={shieldTop} width={w} height={Math.max(2, shieldH)} rx="4" fill="#1f9d63" fillOpacity="0.9" />
        {/* bar 3: timing (floating, amber) */}
        <rect x={xs[2]} y={timingTop} width={w} height={Math.max(2, timingH)} rx="4" fill="#b9791a" fillOpacity="0.9" />
        {/* bar 4: loan (full) */}
        <rect x={xs[3]} y={yFor(end)} width={w} height={baseY - yFor(end)} rx="4" fill={B_COLOR} />
        <g fontSize="12.5" fontWeight="800" textAnchor="middle">
          <text x={xs[0] + w / 2} y={yFor(start) - 8} fill="#0f1729">{inrShort(start)}</text>
          <text x={xs[1] + w / 2} y={shieldTop - 8} fill="#1f9d63">+ {inrShort(shield)}</text>
          <text x={xs[2] + w / 2} y={timingTop - 8} fill="#b9791a">{inrShort(timing)}</text>
          <text x={xs[3] + w / 2} y={yFor(end) - 8} fill="#0f1729">{inrShort(end)}</text>
        </g>
        <g textAnchor="middle" fontSize="11.5" fontWeight="800">
          <text x={xs[0] + w / 2} y={258} fill={B_COLOR}>Pay CASH</text>
          <text x={xs[1] + w / 2} y={258} fill="#1f9d63">+ Tax-shield</text>
          <text x={xs[2] + w / 2} y={258} fill="#b9791a">Timing adj</text>
          <text x={xs[3] + w / 2} y={258} fill={B_COLOR}>Take LOAN</text>
        </g>
        <g textAnchor="middle" fontSize="10" fontWeight="700" fill="#8a93a8">
          <text x={xs[0] + w / 2} y={273}>pay-cash result</text>
          <text x={xs[1] + w / 2} y={273}>reinvested</text>
          <text x={xs[2] + w / 2} y={273}>lump vs SIP</text>
          <text x={xs[3] + w / 2} y={273} fill={wf.result.winner === "loan" ? "#1f9d63" : "#8a93a8"} fontWeight="900">
            {wf.result.winner === "loan" ? "★ WINS" : "loan result"}
          </text>
        </g>
      </svg>
    </div>
  );
}

/* --------------------------------------------------------------- §5 summary */

function BottomLine({ a, b }: { a: ActorResult; b: ActorResult }) {
  const flip = a.result.winner !== b.result.winner;
  const line = (res: ActorResult) => {
    const r = res.result;
    const loan = r.winner === "loan";
    const be = Number.isFinite(res.breakEven) ? `${res.breakEven.toFixed(1)}%` : "—";
    return (
      <p key={res.actor.id}>
        <b className="n">
          {res.actor.name} should {loan ? "take the loan" : "pay cash"}
        </b>{" "}
        ({inrShort(loan ? r.corpusLoanNet : r.corpusCashNet)} vs {inrShort(loan ? r.corpusCashNet : r.corpusLoanNet)},{" "}
        <b className={loan ? "g" : "w"}>{loan ? "loan" : "cash"} +{inrShort(Math.abs(r.deltaAfterTax))}</b>). Break-even
        sits at <b className="n">{be}</b>
        {r.interestDeductible
          ? " — the deductible interest pulls it down, so the loan gets ahead sooner."
          : " — with no interest set-off, only the freed lump’s head-start helps."}
      </p>
    );
  };
  return (
    <div className="summary">
      <div className="ico" aria-hidden="true">
        🎯
      </div>
      <div>
        <h3>
          Same {inrShort(a.result.loanAmount)} loan, same expected return
          {flip ? " — opposite answers." : "."}
        </h3>
        {line(a)}
        {line(b)}
        <p>
          <b className="n">The interest tax-shield is the whole story.</b> Two buyers, one input sheet, one expected
          return — and the verdict {flip ? "flips" : "can flip"} purely because one buyer can deduct the interest and
          the other cannot. That is exactly why you compare buyers side by side.
        </p>
      </div>
    </div>
  );
}

/** A readable [min,max] axis domain that hugs the data so close finishes stay legible. */
function niceDomain(lo: number, hi: number): { min: number; max: number } {
  const span = Math.max(1, hi - lo);
  const pad = span * 0.15 + 1;
  const step = 100_000;
  const min = Math.max(0, Math.floor((lo - pad) / step) * step);
  const max = Math.ceil((hi + pad) / step) * step;
  return { min, max: Math.max(max, min + step) };
}
