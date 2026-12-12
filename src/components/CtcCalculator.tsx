import { useMemo, useState } from "react";
import {
  computeTax,
  decomposeCTC,
  optimize,
  slabBreakdown,
  leverCaps,
  STANDARD_DEDUCTION,
  type Inputs,
  type IntakeAnswers,
  type Regime,
  type SlabRow,
} from "../lib/ctc-tax";
import { inr, inrShort } from "../lib/format";
import { TAX_YEAR_LABEL } from "../lib/tax-year";

interface CtcCalculatorProps {
  onNavigate: (view: string) => void;
}

/** Slab-rate → bar colour, matching the R8 mockup's slab palette. */
const RATE_COLOR: Record<string, string> = {
  "0": "var(--s0)",
  "0.05": "var(--s5)",
  "0.1": "var(--s10)",
  "0.15": "var(--s15)",
  "0.2": "var(--s20)",
  "0.25": "var(--s25)",
  "0.3": "var(--s30)",
};
const colorFor = (rate: number): string => RATE_COLOR[String(rate)] ?? "var(--s0)";

/** One row of the full CTC breakup table. `group` rows are sub-headers. */
type BreakRow =
  | { group: string }
  | { label: string; value: number; color: string; goes: string };

const isGroup = (r: BreakRow): r is { group: string } => "group" in r;

/**
 * Salary & Tax Optimizer — R8 "professional" view.
 *
 * A complete salary + income-tax calculator: CTC-to-take-home breakup, slab-by-slab
 * tax, old-vs-new regime comparison with pros/cons + break-even, improvement moves,
 * the full deduction lever map, and an FAQ/glossary. EVERY rupee figure is derived
 * from the engine in ../lib/ctc-tax.ts (decomposeCTC / optimize / computeTax /
 * slabBreakdown) — this component contains no hand-rolled tax math. The CTC breakup
 * is constructed to sum exactly to the entered CTC, and the slab rows reconcile to
 * computeTax(...).baseTax by construction (same NEW_SLABS/OLD_SLABS tables).
 */
export function CtcCalculator({ onNavigate }: CtcCalculatorProps) {
  const [ctc, setCtc] = useState(2_200_000);
  const [basicPct, setBasicPct] = useState(40);
  const [hraPct, setHraPct] = useState(50);
  const [rentAmt, setRentAmt] = useState(300_000);
  const [answers, setAnswers] = useState<IntakeAnswers>({
    payRent: false,
    homeLoan: false,
    invests: false,
    employerNps: true,
  });
  const [metro, setMetro] = useState(true);

  const inputs: Inputs = useMemo(
    () => ({
      basicPct,
      hraPct,
      annualRent: answers.payRent ? rentAmt : 0,
      metro,
      professionalTax: 2_400,
      salaried: true,
      medicalPremiumCap: 50_000,
      employerNps: answers.employerNps,
    }),
    [basicPct, hraPct, answers.payRent, answers.employerNps, rentAmt, metro],
  );

  const decomp = useMemo(() => decomposeCTC(ctc, inputs), [ctc, inputs]);
  const result = useMemo(() => optimize(ctc, inputs, answers), [ctc, inputs, answers]);

  const newWins = result.winningRegime === "new";
  const winRegime: Regime = result.winningRegime;
  const winName = newWins ? "New regime" : "Old regime";
  const winTax = newWins ? result.taxNew : result.taxOld;

  const emptyCtc = ctc <= 0;

  // NPS employer 80CCD(2): the star lever, sourced from the engine allocation.
  const npsAmt = decomp.basic > 0 && answers.employerNps ? leverCaps(decomp.basic, "new").nps80CCD2 : 0;
  // Tax saved by the winning structure vs the cheaper unstructured baseline.
  const npsSave = result.taxSaved;

  // Monthly take-home: gross less your EPF, employer NPS (locked), PT and tax. The
  // engine's decomp.takeHome already nets EPF + PT; we additionally net the employer
  // NPS contribution (locked retirement, not cash) and the winning regime's tax.
  const annualTakeHome = emptyCtc ? 0 : Math.max(0, decomp.takeHome - npsAmt - winTax);
  const monthlyTakeHome = annualTakeHome / 12;
  const lockedMonthly = emptyCtc
    ? 0
    : (decomp.employeeEPF + decomp.employerEPF + decomp.gratuity + npsAmt) / 12;

  // ---- Full CTC breakup (sums EXACTLY to the entered CTC) -----------------
  // CTC = take-home + your EPF + employer EPF + gratuity + employer NPS + PT + tax.
  const breakup = useMemo<BreakRow[]>(() => {
    if (emptyCtc) return [];
    const rows: BreakRow[] = [
      { group: "IN YOUR HAND" },
      { label: "Take-home (in-hand cash)", value: annualTakeHome, color: "var(--c-take)", goes: "your bank, monthly" },
      { group: "LOCKED SAVINGS — yours, grows tax-free, just not cash today 🔒" },
      { label: "Your EPF (12% of Basic)", value: decomp.employeeEPF, color: "var(--c-epf)", goes: "PF account — taken from your salary" },
      { label: "Employer EPF (12% of Basic)", value: decomp.employerEPF, color: "var(--c-basic)", goes: "PF account — paid by company, extra" },
      { label: "Gratuity (4.81% of Basic)", value: decomp.gratuity, color: "var(--c-grat)", goes: "paid on exit (5+ yrs)" },
    ];
    if (npsAmt > 0) {
      rows.push({ label: "Employer NPS 80CCD(2)", value: npsAmt, color: "var(--c-nps)", goes: "your pension account" });
    }
    rows.push(
      { group: "DEDUCTED" },
      { label: "Professional tax", value: decomp.professionalTax, color: "var(--c-pt)", goes: "state government" },
      { label: "Income tax", value: winTax, color: "var(--c-tax)", goes: "central government" },
    );
    return rows;
  }, [emptyCtc, annualTakeHome, decomp, npsAmt, winTax]);

  const breakItems = breakup.filter((r): r is Exclude<BreakRow, { group: string }> => !isGroup(r));
  const breakTotal = breakItems.reduce((a, x) => a + x.value, 0);

  // ---- Slab build-up for the winning regime ------------------------------
  // Taxable = gross − (winning-regime deductions) − standard deduction. We derive
  // it from the same allocation the engine optimised, then ask the engine for the
  // slab rows + the authoritative tax detail on that taxable income.
  const slab = useMemo(() => {
    const a = result.allocation;
    const winningDeductions = newWins
      ? a.nps80CCD2
      : a.nps80CCD2 +
        (a.hraExempt ?? 0) +
        (a.meal ?? 0) +
        (a.sec80C ?? 0) +
        (a.sec80CCD1B ?? 0) +
        (a.sec80D ?? 0) +
        (a.sec24b ?? 0);
    const taxableFinal = Math.max(0, decomp.grossSalary - winningDeductions - STANDARD_DEDUCTION[winRegime]);
    const rows: SlabRow[] = slabBreakdown(taxableFinal, winRegime);
    // computeTax on the SAME taxable (salaried:false, since SD already removed) —
    // Σ rows.taxForSlab === detail.baseTax by construction.
    const detail = computeTax(taxableFinal, winRegime, { salaried: false });
    return { taxableFinal, rows, detail, winningDeductions };
  }, [result.allocation, decomp.grossSalary, newWins, winRegime]);

  // Engine-truth tax detail per regime (for the regime bars + per-regime breakdown).
  const taxNewDetail = useMemo(() => {
    const taxable = Math.max(0, decomp.grossSalary - (answers.employerNps ? leverCaps(decomp.basic, "new").nps80CCD2 : 0) - STANDARD_DEDUCTION.new);
    return computeTax(taxable, "new", { salaried: false });
  }, [decomp.grossSalary, decomp.basic, answers.employerNps]);

  const taxOldDetail = useMemo(() => {
    const a = result.allocation;
    const oldDed =
      a.nps80CCD2 +
      (a.hraExempt ?? 0) +
      (a.meal ?? 0) +
      (a.sec80C ?? 0) +
      (a.sec80CCD1B ?? 0) +
      (a.sec80D ?? 0) +
      (a.sec24b ?? 0);
    const taxable = Math.max(0, decomp.grossSalary - oldDed - STANDARD_DEDUCTION.old);
    return computeTax(taxable, "old", { salaried: false });
  }, [result.allocation, decomp.grossSalary]);

  const setAnswer = <K extends keyof IntakeAnswers>(key: K, value: IntakeAnswers[K]) =>
    setAnswers((prev) => ({ ...prev, [key]: value }));

  const anyOff = !answers.payRent || !answers.invests || !answers.homeLoan;

  // The lever-map old-regime per-row marginal saving: removing a single lever from
  // the optimised old allocation and re-taxing shows what that lever is worth.
  const oldMargin = (leverValue: number): number => {
    if (leverValue <= 0) return 0;
    const a = result.allocation;
    const oldDed =
      a.nps80CCD2 +
      (a.hraExempt ?? 0) +
      (a.meal ?? 0) +
      (a.sec80C ?? 0) +
      (a.sec80CCD1B ?? 0) +
      (a.sec80D ?? 0) +
      (a.sec24b ?? 0);
    const taxableWith = Math.max(0, decomp.grossSalary - oldDed - STANDARD_DEDUCTION.old);
    const taxableWithout = Math.max(0, decomp.grossSalary - (oldDed - leverValue) - STANDARD_DEDUCTION.old);
    return Math.max(
      0,
      computeTax(taxableWithout, "old", { salaried: false }).totalTax -
        computeTax(taxableWith, "old", { salaried: false }).totalTax,
    );
  };

  const maxBar = Math.max(taxOldDetail.totalTax, taxNewDetail.totalTax, 1);

  return (
    <div className="ctc-r8">
      <nav className="crumb" aria-label="Breadcrumb">
        <button onClick={() => onNavigate("home")}>Calculators</button> › Salary &amp; Tax Optimizer
      </nav>

      <header className="topbar">
        <div className="brand">
          <div className="logo" aria-hidden="true">
            ₹
          </div>
          <div>
            <h1>Salary &amp; Tax Optimizer</h1>
            <p>Full salary breakup · old vs new regime · take-home &amp; tax-saving — India {TAX_YEAR_LABEL}</p>
          </div>
        </div>
        <span className="live">
          <span className="dot" aria-hidden="true"></span> Live
        </span>
      </header>

      <p className="intro">
        A complete income-tax &amp; salary calculator for salaried professionals in India ({TAX_YEAR_LABEL}).
        Enter your CTC and profile to see your full <b>CTC-to-take-home breakup</b>, slab-by-slab income tax, a
        side-by-side <b>old vs new regime</b> comparison with pros &amp; cons, surcharge handling, and the exact
        deductions (80C, HRA, NPS 80CCD(2), 80D, §24b) that cut your tax.
      </p>

      <div className="callout">
        <span className="ci" aria-hidden="true">
          💡
        </span>
        <div className="ct">
          <b>CTC vs take-home, in one line:</b> your <b>CTC</b> (cost to company) is the <i>total</i> your employer
          spends on you — it is <b>not</b> the money in your bank. It includes locked retirement savings (your &amp;
          employer EPF, gratuity, NPS) and the tax you owe. Your <b>take-home</b> is what&rsquo;s left after those.
        </div>
      </div>

      <main id="main">
        {/* 1. INPUTS */}
        <div className="sec-head" id="profile">
          <span className="sec-num" aria-hidden="true">
            1
          </span>
          <div>
            <h2>Your salary &amp; profile</h2>
            <p>We tailor the deductions to what you actually have.</p>
          </div>
        </div>
        <section className="card intake" aria-label="Your salary and profile">
          <div className="frow">
            <div className="field">
              <label htmlFor="ctc">Annual CTC (cost to company), per year</label>
              <div className="input-wrap">
                <span className="sym" aria-hidden="true">
                  ₹
                </span>
                <input
                  id="ctc"
                  className="num"
                  type="text"
                  inputMode="numeric"
                  aria-label="Annual salary (CTC)"
                  value={ctc.toLocaleString("en-IN")}
                  onChange={(e) => {
                    const n = parseInt(e.target.value.replace(/[^0-9]/g, ""), 10);
                    setCtc(Number.isNaN(n) ? 0 : n);
                  }}
                />
                <span className="suffix">/ yr</span>
              </div>
            </div>
            <div className="field">
              <label htmlFor="basic">Basic pay, as a percent of CTC</label>
              <div className="input-wrap">
                <input
                  id="basic"
                  className="num"
                  type="text"
                  inputMode="numeric"
                  aria-label="Basic pay percent of CTC"
                  style={{ width: "60px" }}
                  value={basicPct || ""}
                  onChange={(e) => {
                    let n = parseInt(e.target.value.replace(/[^0-9]/g, ""), 10);
                    if (Number.isNaN(n)) n = 0;
                    setBasicPct(Math.min(100, n));
                  }}
                />
                <span className="suffix">% of CTC</span>
              </div>
              <div className="smallnote" style={{ marginTop: "5px" }}>
                Usually 40–50% — see &ldquo;Basic&rdquo; on your payslip. The default is fine to start.
              </div>
            </div>
          </div>
          <div className="chips" role="group" aria-label="Your tax profile">
            <button className="choice" data-q="metro" aria-pressed={metro} onClick={() => setMetro((v) => !v)}>
              🏙️ Metro city
            </button>
            <button
              className="choice"
              data-q="rent"
              aria-pressed={answers.payRent}
              onClick={() => setAnswer("payRent", !answers.payRent)}
            >
              🏠 I pay rent
            </button>
            <button
              className="choice"
              data-q="invest"
              aria-pressed={answers.invests}
              onClick={() => setAnswer("invests", !answers.invests)}
            >
              📈 I invest (80C/80D)
            </button>
            <button
              className="choice"
              data-q="loan"
              aria-pressed={answers.homeLoan}
              onClick={() => setAnswer("homeLoan", !answers.homeLoan)}
            >
              🏦 Home loan
            </button>
            <button
              className="choice"
              data-q="nps"
              aria-pressed={answers.employerNps}
              onClick={() => setAnswer("employerNps", !answers.employerNps)}
            >
              ✓ Employer offers NPS
            </button>
          </div>
          {answers.payRent && (
            <div id="rentRow">
              <label className="sr-only" htmlFor="rentAmt">
                Annual rent
              </label>
              <span className="miniwrap">
                <span className="sym" aria-hidden="true">
                  ₹
                </span>
                <input
                  id="rentAmt"
                  className="num"
                  type="text"
                  inputMode="numeric"
                  aria-label="Annual rent"
                  value={rentAmt.toLocaleString("en-IN")}
                  onChange={(e) => {
                    const n = parseInt(e.target.value.replace(/[^0-9]/g, ""), 10);
                    setRentAmt(Number.isNaN(n) ? 0 : n);
                  }}
                />
                <span className="suffix">rent / yr</span>
              </span>
              <label className="sr-only" htmlFor="hraPct">
                HRA component as percent of Basic
              </label>
              <span className="miniwrap">
                <input
                  id="hraPct"
                  className="num"
                  type="text"
                  inputMode="numeric"
                  aria-label="HRA percent of Basic"
                  style={{ width: "46px" }}
                  value={hraPct || ""}
                  onChange={(e) => {
                    let n = parseInt(e.target.value.replace(/[^0-9]/g, ""), 10);
                    if (Number.isNaN(n)) n = 0;
                    setHraPct(Math.min(100, n));
                  }}
                />
                <span className="suffix">HRA % of Basic</span>
              </span>
            </div>
          )}
          <p className="smallnote">
            Defaults assume a salaried taxpayer. Basic pay drives EPF, gratuity, HRA and NPS limits.{" "}
            <a href="#glossary">See the glossary</a> for any term.
          </p>
        </section>

        {/* 2. RESULT */}
        <div className="sec-head" id="results">
          <span className="sec-num" aria-hidden="true">
            2
          </span>
          <div>
            <h2>Your result at a glance</h2>
            <p>Recommended regime, take-home and tax — auto-computed.</p>
          </div>
        </div>
        <section className="card pad" aria-label="Your result at a glance">
          <div className="kpis" aria-live="polite" data-testid="kpis">
            <div className="kpi take">
              <div className="kl">Monthly take-home (in-hand)</div>
              <div className="kv" data-testid="kpi-take">
                {emptyCtc ? "₹0" : inr(monthlyTakeHome)}
              </div>
              <div className="ks">
                {emptyCtc ? (
                  "enter your annual CTC above to see your monthly take-home"
                ) : (
                  <>
                    cash to your bank · <b>+ {inr(lockedMonthly)}/mo</b> locked into PF &amp; pension (your wealth)
                  </>
                )}
              </div>
            </div>
            <div className="kpi regime">
              <div className="kl">Cheaper regime</div>
              <div className="kv" data-testid="kpi-regime">
                {winName}
              </div>
              <div className="ks">{newWins ? "lower rates win" : "your deductions win"}</div>
            </div>
            <div className="kpi tax">
              <div className="kl">Income tax / year</div>
              <div className="kv" data-testid="kpi-tax">
                {inr(emptyCtc ? 0 : winTax)}
              </div>
              <div className="ks">incl. 4% cess &amp; surcharge</div>
            </div>
            <div className="kpi save">
              <div className="kl">{answers.employerNps ? "Tax saved via NPS" : "You could save with NPS"}</div>
              <div className="kv" data-testid="kpi-save">
                {inr(emptyCtc ? 0 : npsSave)}
              </div>
              <div className="ks">{answers.employerNps ? "already applied below" : "if your employer adds NPS"}</div>
            </div>
          </div>
          <p className="sr-only" data-testid="live-summary">
            {emptyCtc
              ? "Enter your annual CTC to compute your take-home and tax."
              : `Take-home ${inr(monthlyTakeHome)} per month. ${winName} is cheaper. Income tax ${inr(winTax)} per year.`}
          </p>
          <p className="smallnote" style={{ marginTop: "12px" }}>
            Your income tax is <b>already subtracted</b> from the take-home shown above — it is not a separate bill.{" "}
            <b>Employer NPS</b> is assumed available; turn off the chip in section 1 if your company doesn&rsquo;t offer
            it.
          </p>
        </section>

        {/* 3. BREAKUP */}
        <div className="sec-head" id="breakup">
          <span className="sec-num" aria-hidden="true">
            3
          </span>
          <div>
            <h2>Where your CTC goes — full breakup</h2>
            <p>Your cost-to-company splits into in-hand cash, locked retirement savings, and tax.</p>
          </div>
        </div>
        <section className="card pad" aria-label="Full CTC breakup">
          {emptyCtc ? (
            <p className="smallnote">Enter your annual CTC above to see the full breakup.</p>
          ) : (
            <>
              <div className="breakbar" role="img" aria-label={`CTC of ${inr(breakTotal)} split`}>
                {breakItems.map((x, i) => (
                  <div
                    key={i}
                    className="seg"
                    style={{ width: `${(x.value / breakTotal) * 100}%`, background: x.color }}
                    title={`${x.label}: ${inr(x.value)}`}
                  />
                ))}
              </div>
              <div className="blegend">
                {breakItems.map((x, i) => {
                  const p = (x.value / breakTotal) * 100;
                  const pt = p < 1 ? "<1%" : `${Math.round(p)}%`;
                  return (
                    <span key={i}>
                      <i style={{ background: x.color }} />
                      {x.label} <b style={{ color: "var(--ink)" }}>{pt}</b>
                    </span>
                  );
                })}
                <span style={{ color: "var(--ink-faint)", fontWeight: 600 }}>% of CTC, rounded</span>
              </div>
              <div className="table-scroll" tabIndex={0} role="region" aria-label="CTC breakup table (scrollable)">
                <table className="brk" data-testid="breakup-table">
                  <thead>
                    <tr>
                      <th scope="col">Component &amp; where it goes</th>
                      <th scope="col">Amount/yr</th>
                    </tr>
                  </thead>
                  <tbody>
                    {breakup.map((r, i) =>
                      isGroup(r) ? (
                        <tr className="group" key={i}>
                          <td colSpan={2}>{r.group}</td>
                        </tr>
                      ) : (
                        <tr key={i}>
                          <td>
                            <span className="sw" style={{ background: r.color }} />
                            {r.label}
                            <small className="goes-sub">{r.goes}</small>
                          </td>
                          <td>{inr(r.value)}</td>
                        </tr>
                      ),
                    )}
                    <tr className="tot">
                      <td>Total CTC</td>
                      <td data-testid="breakup-total">{inr(breakTotal)}</td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </>
          )}
        </section>

        {/* 4. TAX */}
        <div className="sec-head" id="tax">
          <span className="sec-num" aria-hidden="true">
            4
          </span>
          <div>
            <h2>How your tax is calculated</h2>
            <p>Slab-by-slab on your taxable income, in the cheaper regime.</p>
          </div>
        </div>
        <section className="card pad" aria-label="How your tax is calculated">
          <div className="slab-title">
            <span className="chip" aria-hidden="true">
              📊
            </span>
            <h3>
              {winName} slabs on {inr(slab.taxableFinal)} taxable income
            </h3>
          </div>
          <div className="slab-sub">
            Taxable = gross {inr(decomp.grossSalary)}{" "}
            <span style={{ color: "var(--ink-faint)" }}>
              (your CTC minus the company&rsquo;s EPF, gratuity &amp; NPS)
            </span>{" "}
            − standard deduction {inr(STANDARD_DEDUCTION[winRegime])} − your deductions {inr(slab.winningDeductions)} ={" "}
            <b>{inr(slab.taxableFinal)}</b> — taxed band-by-band.
          </div>
          <div className="slabbar" role="img" aria-label="Taxable income split by slab">
            {slab.rows.map((x, i) => {
              const w = (x.incomeInSlab / Math.max(slab.taxableFinal, 1)) * 100;
              return (
                <span key={i} style={{ width: `${w}%`, background: colorFor(x.rate) }}>
                  {w > 11 ? `${x.rate * 100}%` : ""}
                </span>
              );
            })}
          </div>
          <div className="table-scroll" tabIndex={0} role="region" aria-label="Slab-by-slab tax table (scrollable)">
            <table className="slab" data-testid="slab-table">
              <thead>
                <tr>
                  <th scope="col">Slab range</th>
                  <th scope="col">Income in band</th>
                  <th scope="col">Rate</th>
                  <th scope="col">Tax</th>
                  <th scope="col">Running</th>
                </tr>
              </thead>
              <tbody>
                {(() => {
                  let run = 0;
                  return slab.rows.map((x, i) => {
                    run += x.taxForSlab;
                    return (
                      <tr key={i}>
                        <td>
                          <span className="swatch" style={{ background: colorFor(x.rate) }} />
                          {inr(x.lower)} – {x.upper === Infinity ? "above" : inr(x.upper)}
                        </td>
                        <td>{inr(x.incomeInSlab)}</td>
                        <td>
                          <span className="rate-tag">{x.rate * 100}%</span>
                        </td>
                        <td className={x.taxForSlab === 0 ? "muted" : ""} data-testid="slab-tax">
                          {x.taxForSlab === 0 ? "₹0" : inr(x.taxForSlab)}
                        </td>
                        <td className={run === 0 ? "muted" : ""}>{run === 0 ? "₹0" : inr(run)}</td>
                      </tr>
                    );
                  });
                })()}
                <tr className="total">
                  <td>Slab tax</td>
                  <td></td>
                  <td></td>
                  <td data-testid="slab-base-tax">{inr(slab.detail.baseTax)}</td>
                  <td>{inr(slab.detail.baseTax)}</td>
                </tr>
              </tbody>
            </table>
          </div>
          <div className="afterslab">
            On top of the <b>{inr(slab.detail.baseTax)}</b> slab tax:{" "}
            {slab.detail.rebate > 0 ? (
              <>
                a <b>§87A rebate</b> makes it ₹0 (a rebate for taxable income under{" "}
                {winRegime === "new" ? "₹12L" : "₹5L"})
              </>
            ) : (
              <>
                the <b>§87A rebate</b> doesn&rsquo;t apply (only up to {winRegime === "new" ? "₹12L" : "₹5L"} taxable;
                yours is higher)
              </>
            )}{" "}
            · <b>+ 4% cess</b> → {inr(slab.detail.cess)}
            {slab.detail.surcharge > 0 ? (
              <>
                {" "}
                · <b>surcharge</b> → {inr(slab.detail.surcharge)}
                {slab.detail.surchargeMarginalRelief > 0
                  ? ` (after ${inr(slab.detail.surchargeMarginalRelief)} marginal relief)`
                  : ""}
              </>
            ) : (
              <>
                {" "}
                · <b>surcharge</b> (only above ₹50L taxable) → ₹0
              </>
            )}
            .{" "}
            <b>
              Final tax = <span className="gp">{inr(slab.detail.totalTax)}</span>.
            </b>
          </div>
        </section>

        {/* 5. REGIME */}
        <div className="sec-head" id="regime">
          <span className="sec-num" aria-hidden="true">
            5
          </span>
          <div>
            <h2>Old vs New regime — which wins &amp; why</h2>
            <p>Each bar built from the slab colours above; pros &amp; cons of each below.</p>
          </div>
        </div>
        <section className="card pad" aria-label="Old vs New regime comparison">
          <RegimeBar
            label="Old regime"
            taxable={taxOldDetail.taxable}
            regime="old"
            detail={taxOldDetail}
            maxBar={maxBar}
            isWinner={!newWins}
          />
          <RegimeBar
            label="New regime"
            taxable={taxNewDetail.taxable}
            regime="new"
            detail={taxNewDetail}
            maxBar={maxBar}
            isWinner={newWins}
          />
          <p className="afterslab" data-testid="why-text">
            {newWins ? (
              <>
                Old would tax you <b>{inr(taxOldDetail.totalTax)}</b>, New just{" "}
                <b className="gp">{inr(taxNewDetail.totalTax)}</b> — you save{" "}
                <b>{inr(Math.max(0, taxOldDetail.totalTax - taxNewDetail.totalTax))}</b> on New. New wins because your
                deductions don&rsquo;t out-weigh its lower rates.
              </>
            ) : (
              <>
                New would tax you <b>{inr(taxNewDetail.totalTax)}</b>, Old just{" "}
                <b className="gp">{inr(taxOldDetail.totalTax)}</b> — you save{" "}
                <b>{inr(Math.max(0, taxNewDetail.totalTax - taxOldDetail.totalTax))}</b> on Old. Old wins because your
                rent/investments/loan deductions beat New&rsquo;s lower rates.
              </>
            )}
          </p>
          <div className="breakeven">
            {newWins ? (
              <>
                <b>Break-even:</b> the old regime only becomes cheaper once your old-only deductions (HRA + 80C + 80D +
                80CCD(1B) + §24b) grow large enough to out-subtract New&rsquo;s lower rates. As your rent, investments
                and loan grow, this tool re-picks the cheaper regime automatically.
              </>
            ) : (
              <>
                <b>Break-even:</b> your deductions already tip the balance to Old. If they shrink, New takes over.
              </>
            )}
          </div>
          <div className="proscons">
            <div className={`pc new${newWins ? " win" : ""}`}>
              <h3>
                <span className="pill">NEW</span> Lower rates, no paperwork
              </h3>
              <ul>
                <li className="pro">
                  <span className="m" aria-hidden="true">
                    ✓
                  </span>
                  <span className="sr-only">Pro: </span> Lower slab rates on every band (0/5/10/15/20/25/30%)
                </li>
                <li className="pro">
                  <span className="m" aria-hidden="true">
                    ✓
                  </span>
                  <span className="sr-only">Pro: </span> Higher ₹75,000 standard deduction; ₹60,000 §87A rebate makes
                  tax nil up to ₹12L taxable
                </li>
                <li className="pro">
                  <span className="m" aria-hidden="true">
                    ✓
                  </span>
                  <span className="sr-only">Pro: </span> No proofs to keep — simplest to file
                </li>
                <li className="con">
                  <span className="m" aria-hidden="true">
                    ✗
                  </span>
                  <span className="sr-only">Con: </span> No HRA, 80C, 80D, §24b — only employer NPS 80CCD(2) survives
                </li>
              </ul>
              <div className="verdict">
                Your tax here: <b>{inr(taxNewDetail.totalTax)}</b>
                {newWins ? " — ✓ cheaper for you" : ""}
              </div>
            </div>
            <div className={`pc old${!newWins ? " win" : ""}`}>
              <h3>
                <span className="pill">OLD</span> Higher rates, more deductions
              </h3>
              <ul>
                <li className="pro">
                  <span className="m" aria-hidden="true">
                    ✓
                  </span>
                  <span className="sr-only">Pro: </span> Claim HRA, 80C (₹1.5L), 80CCD(1B) (₹50k), 80D, §24b (₹2L)
                </li>
                <li className="pro">
                  <span className="m" aria-hidden="true">
                    ✓
                  </span>
                  <span className="sr-only">Pro: </span> Wins when your rent + investments + loan interest are large
                </li>
                <li className="con">
                  <span className="m" aria-hidden="true">
                    ✗
                  </span>
                  <span className="sr-only">Con: </span> Higher rates (5/20/30%) and a lower ₹50,000 standard deduction
                </li>
                <li className="con">
                  <span className="m" aria-hidden="true">
                    ✗
                  </span>
                  <span className="sr-only">Con: </span> Needs rent receipts, investment &amp; insurance proofs
                </li>
              </ul>
              <div className="verdict">
                Your tax here: <b>{inr(taxOldDetail.totalTax)}</b>
                {!newWins ? " — ✓ cheaper for you" : ""}
              </div>
            </div>
          </div>
        </section>

        {/* 6. IMPROVE */}
        <div className="sec-head" id="improve">
          <span className="sec-num" aria-hidden="true">
            6
          </span>
          <div>
            <h2>How to improve your take-home</h2>
            <p>Concrete, legal moves — what&rsquo;s already applied and what&rsquo;s still available.</p>
          </div>
        </div>
        <section className="card pad" aria-label="How to improve your take-home">
          <div className="moves">
            {answers.employerNps ? (
              <Move
                cls="done"
                icon="✅"
                title="Employer NPS 80CCD(2) — already applied"
                save={`−${inr(npsSave)}`}
                saveSub="saved/yr"
              >
                14% of Basic (<b>{inr(npsAmt)}</b>) is routed to your NPS by your employer. It works in <b>both</b>{" "}
                regimes and is already folded into your tax above.
              </Move>
            ) : (
              <Move cls="hot" icon="🎁" title="Ask HR for an NPS 80CCD(2) contribution" save="ask HR" saveSub="">
                The only deduction that works in <b>both</b> regimes — up to 14% of Basic. Biggest single move available.
              </Move>
            )}
            {!answers.payRent && (
              <Move icon="🏠" title="Claim HRA if you pay rent" save="old only" saveSub="">
                HRA exemption (old regime) = least of actual HRA, rent − 10% of Basic, and 50%/40% of Basic. Toggle
                &ldquo;I pay rent&rdquo;.
              </Move>
            )}
            {!answers.invests && (
              <Move icon="📈" title="Use 80C / 80CCD(1B) / 80D (old regime)" save="old only" saveSub="">
                Fill 80C to ₹1.5L (EPF, ELSS, PPF), add ₹50k 80CCD(1B) and 80D health cover.
              </Move>
            )}
            {!answers.homeLoan && (
              <Move icon="🏦" title="Home-loan interest §24b (old regime)" save="old only" saveSub="">
                Up to ₹2L of self-occupied home-loan interest is deductible in the old regime.
              </Move>
            )}
            <Move icon="⚖️" title="Re-check your regime every year" save="free" saveSub="">
              As rent, investments and loan grow, the old regime can overtake. This tool re-picks the cheaper one
              automatically.
            </Move>
          </div>
        </section>

        {/* 7. DEDUCTIONS */}
        <div className="sec-head" id="deductions">
          <span className="sec-num" aria-hidden="true">
            7
          </span>
          <div>
            <h2>Every deduction × both regimes</h2>
            <p>The full lever map — what applies where, and how much it saves.</p>
          </div>
        </div>
        <section className="card pad" aria-label="Every deduction by regime">
          <div className="lc-head">
            <span className="chip" aria-hidden="true">
              🎚️
            </span>
            <h3>All deductions · both regimes</h3>
            <div className="lc-legend">
              <span className="lg">
                <span className="tick" aria-hidden="true">
                  ✓
                </span>{" "}
                applies
              </span>
              <span className="lg">
                <span className="cross" aria-hidden="true">
                  ✗
                </span>{" "}
                not available
              </span>
              <span className="lg">
                <span className="tag-both">★ both</span> works in New too
              </span>
            </div>
          </div>
          <div className="lc-sub">
            Tax-saved reflects the <b>{newWins ? "New" : "Old"}</b> regime (the one we recommend).
          </div>
          <div className="why0">
            {anyOff
              ? "Rows showing “₹0 / Old-regime only” simply don’t apply to your profile yet — turn on the matching chip in section 1 to activate them. They’re opportunities, not errors."
              : "All your eligible deductions are switched on."}
          </div>
          <div className="table-scroll" tabIndex={0} role="region" aria-label="All deductions by regime (scrollable)">
            <table className="lm" data-testid="lever-map">
              <thead>
                <tr>
                  <th scope="col">Deduction</th>
                  <th scope="col">Input</th>
                  <th scope="col">
                    <span className="colpill old">OLD</span>
                    <span className="colwin">if old</span>
                  </th>
                  <th scope="col" className="colnew">
                    <span className="colpill new">NEW</span>
                    <span className="colwin">{newWins ? "✓ recommended" : ""}</span>
                  </th>
                  <th scope="col">Tax saved</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td>
                    <span className="lname">Standard deduction</span>
                    <span className="lsec">flat — every salaried person</span>
                  </td>
                  <td className="cell-muted" data-l="Input">
                    Auto
                  </td>
                  <td data-l="Old">
                    {inr(STANDARD_DEDUCTION.old)} <span className="tag-applies">✓</span>
                  </td>
                  <td className="colnew" data-l="New">
                    {inr(STANDARD_DEDUCTION.new)} <span className="tag-applies">✓</span>
                  </td>
                  <td className="save-c" data-l="Tax saved">
                    built in
                  </td>
                </tr>
                <tr className="row-star">
                  <td>
                    <span className="lname">
                      <span className="lstar" aria-hidden="true">
                        ★
                      </span>{" "}
                      Employer NPS 80CCD(2)
                    </span>
                    <span className="lsec">14% of Basic — both regimes</span>
                  </td>
                  <td data-l="Input">{answers.employerNps ? inr(npsAmt) : <span className="cell-muted">No NPS</span>}</td>
                  <td data-l="Old">
                    {answers.employerNps ? (
                      <>
                        {inr(result.allocation.nps80CCD2)} <span className="tag-applies">✓</span>
                      </>
                    ) : (
                      <>
                        ₹0{" "}
                        <span className="cross" aria-hidden="true">
                          ✗
                        </span>
                      </>
                    )}
                  </td>
                  <td className="colnew" data-l="New">
                    {answers.employerNps ? (
                      <>
                        {inr(npsAmt)} <span className="tag-both">★ BOTH</span>
                      </>
                    ) : (
                      <span className="tag-old">Old-regime only</span>
                    )}
                  </td>
                  <td className="save-c" data-l="Tax saved">
                    {npsSave > 0 ? inr(npsSave) : "—"}
                  </td>
                </tr>
                <OldLeverRow
                  name="HRA exemption"
                  sec="rent benefit · §10(13A)"
                  on={answers.payRent}
                  value={result.allocation.hraExempt ?? 0}
                  saved={oldMargin(result.allocation.hraExempt ?? 0)}
                />
                <OldLeverRow
                  name="Section 80C"
                  sec="ELSS / PPF / insurance — cap ₹1.5L"
                  on={answers.invests}
                  value={result.allocation.sec80C ?? 0}
                  saved={oldMargin(result.allocation.sec80C ?? 0)}
                />
                <OldLeverRow
                  name="Section 80CCD(1B)"
                  sec="your own NPS top-up — cap ₹50k"
                  on={answers.invests}
                  value={result.allocation.sec80CCD1B ?? 0}
                  saved={oldMargin(result.allocation.sec80CCD1B ?? 0)}
                />
                <OldLeverRow
                  name="Section 80D"
                  sec="health insurance — self + parents"
                  on={answers.invests}
                  value={result.allocation.sec80D ?? 0}
                  saved={oldMargin(result.allocation.sec80D ?? 0)}
                />
                <OldLeverRow
                  name="Home-loan interest §24b"
                  sec="self-occupied — cap ₹2L"
                  on={answers.homeLoan}
                  value={result.allocation.sec24b ?? 0}
                  saved={oldMargin(result.allocation.sec24b ?? 0)}
                />
                <tr className="subtotal">
                  <td>Income tax (your answers)</td>
                  <td></td>
                  <td data-l="Old tax">{inr(result.taxOld)}</td>
                  <td className={`colnew ${newWins ? "win-cell" : ""}`} data-l="New tax">
                    {inr(result.taxNew)} {newWins ? "✓" : ""}
                  </td>
                  <td className="save-c" data-l="Tax saved">
                    {npsSave > 0 ? inr(npsSave) : "—"}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </section>

        {/* 8. FAQ + GLOSSARY */}
        <div className="sec-head" id="faq">
          <span className="sec-num" aria-hidden="true">
            8
          </span>
          <div>
            <h2>FAQ &amp; glossary</h2>
            <p>Old vs new regime, slabs, saving tax — and every term explained.</p>
          </div>
        </div>
        <section aria-label="FAQ and glossary">
          <details className="faq" open>
            <summary>
              <span className="q">Q.</span> What&rsquo;s the difference between the old and new tax regime?{" "}
              <span className="cr" aria-hidden="true">
                ▾
              </span>
            </summary>
            <div className="faq-body">
              The <b>new regime</b> (default since FY 2023-24) has <b>lower slab rates</b> and a higher{" "}
              <b>₹75,000 standard deduction</b>, but removes most deductions. The <b>old regime</b> has higher rates but
              lets you subtract <b>HRA, 80C, 80D, home-loan interest (§24b)</b> and more. The cheaper one depends on how
              many deductions you actually claim — this tool computes both and picks the lower.
            </div>
          </details>
          <details className="faq">
            <summary>
              <span className="q">Q.</span> What are the {TAX_YEAR_LABEL} income-tax slabs (new regime)?{" "}
              <span className="cr" aria-hidden="true">
                ▾
              </span>
            </summary>
            <div className="faq-body">
              ₹0–4L <b>nil</b> · ₹4–8L <b>5%</b> · ₹8–12L <b>10%</b> · ₹12–16L <b>15%</b> · ₹16–20L <b>20%</b> · ₹20–24L{" "}
              <b>25%</b> · above ₹24L <b>30%</b>. A <b>₹60,000 §87A rebate</b> makes tax zero up to ₹12L taxable (with
              marginal relief just above ₹12L), then a <b>4% health &amp; education cess</b>. A <b>surcharge</b>{" "}
              (10/15/25%, with marginal relief) applies above ₹50L taxable.
            </div>
          </details>
          <details className="faq">
            <summary>
              <span className="q">Q.</span> How can I legally reduce my income tax?{" "}
              <span className="cr" aria-hidden="true">
                ▾
              </span>
            </summary>
            <div className="faq-body">
              Ask your employer for an <b>NPS 80CCD(2)</b> contribution (the one break that works in <b>both</b>{" "}
              regimes), claim <b>HRA</b> against rent, fill <b>80C</b> to ₹1.5L, add <b>80CCD(1B)</b> ₹50,000,{" "}
              <b>80D</b> health insurance, and <b>§24b</b> home-loan interest in the old regime. Section 6 shows how
              much each saves <i>you</i>.
            </div>
          </details>
          <details className="faq">
            <summary>
              <span className="q">Q.</span> Why is my take-home less than my CTC?{" "}
              <span className="cr" aria-hidden="true">
                ▾
              </span>
            </summary>
            <div className="faq-body">
              CTC includes employer-side costs that never reach your bank: <b>employer EPF</b> (12% of Basic), the{" "}
              <b>gratuity</b> provision (4.81% of Basic), and any <b>employer NPS</b>. Your own <b>EPF</b> (12% of
              Basic), <b>professional tax</b> and <b>income tax</b> are then deducted. Section 3 shows the split between
              in-hand cash, locked savings, and tax.
            </div>
          </details>
          <details className="gloss" id="glossary">
            <summary>
              📖 Glossary — every term on this page{" "}
              <span className="cr" aria-hidden="true">
                ▾
              </span>
            </summary>
            <div className="gloss-body">
              <dl>
                <dt>CTC</dt>
                <dd>Cost to company — the total your employer spends on you, including parts you can&rsquo;t spend now.</dd>
                <dt>Basic pay</dt>
                <dd>The core salary component; EPF, gratuity, HRA and NPS limits are all calculated from it.</dd>
                <dt>Take-home</dt>
                <dd>The in-hand cash that reaches your bank, after EPF, NPS, professional tax and income tax.</dd>
                <dt>EPF</dt>
                <dd>Employees&rsquo; Provident Fund — you contribute 12% of Basic and your employer adds another 12%.</dd>
                <dt>Gratuity</dt>
                <dd>A lump sum your employer sets aside (4.81% of Basic), paid when you leave after 5+ years.</dd>
                <dt>NPS 80CCD(2)</dt>
                <dd>Your employer can route up to 14% of Basic into your pension; it lowers tax in <b>both</b> regimes.</dd>
                <dt>HRA</dt>
                <dd>
                  House Rent Allowance — a tax break on rent you pay (old regime only); exemption = least of actual HRA,
                  rent − 10% of Basic, and 50%/40% of Basic.
                </dd>
                <dt>Section 80C</dt>
                <dd>Up to ₹1.5L deduction for EPF, ELSS, PPF, life insurance and similar (old regime).</dd>
                <dt>Section 80CCD(1B)</dt>
                <dd>An extra ₹50,000 you can put into NPS yourself (old regime).</dd>
                <dt>Section 80D</dt>
                <dd>Deduction for health-insurance premiums, self + parents (old regime).</dd>
                <dt>Section 24(b)</dt>
                <dd>Up to ₹2L deduction for interest on a self-occupied home loan (old regime).</dd>
                <dt>Standard deduction</dt>
                <dd>A flat amount every salaried person subtracts — ₹75,000 (new) or ₹50,000 (old).</dd>
                <dt>Section 87A rebate</dt>
                <dd>A rebate that makes tax zero up to ₹12L taxable (new) / ₹5L (old).</dd>
                <dt>Cess</dt>
                <dd>A 4% health &amp; education cess added on top of your income tax.</dd>
                <dt>Surcharge</dt>
                <dd>An extra charge on very high incomes — 10% above ₹50L, 15% above ₹1Cr, 25% above ₹2Cr (new cap).</dd>
                <dt>Professional tax</dt>
                <dd>A small state-government levy on salaried income (capped ₹2,500/yr).</dd>
              </dl>
            </div>
          </details>
        </section>
      </main>

      <footer className="foot" data-testid="ctc-foot">
        🔒 Planning-grade estimates for India {TAX_YEAR_LABEL}. Not tax advice. Verify with a CA before filing.
      </footer>
    </div>
  );
}

/** A single old-regime-only lever row in the deduction matrix. */
function OldLeverRow({
  name,
  sec,
  on,
  value,
  saved,
}: {
  name: string;
  sec: string;
  on: boolean;
  value: number;
  saved: number;
}) {
  const active = on && value > 0;
  return (
    <tr className={active ? "" : "row-inactive"}>
      <td>
        <span className="lname">{name}</span>
        <span className="lsec">{sec}</span>
      </td>
      <td className={active ? "" : "cell-muted"} data-l="Input">
        {active ? inr(value) : "—"}
      </td>
      <td className={active ? "" : "cell-muted"} data-l="Old">
        {active ? (
          <>
            {inr(value)} <span className="tag-applies">✓</span>
          </>
        ) : (
          <>
            ₹0{" "}
            <span className="cross" aria-hidden="true">
              ✗
            </span>
            <span className="sr-only">not available</span>
          </>
        )}
      </td>
      <td className="colnew" data-l="New">
        <span className="tag-old">Old-regime only</span>
      </td>
      <td className={active ? "save-c" : "cell-muted"} data-l="Tax saved">
        {active && saved > 0 ? inr(saved) : "—"}
      </td>
    </tr>
  );
}

/** One regime tax bar (stacked slab-colour segments + surcharge + cess). */
function RegimeBar({
  label,
  taxable,
  regime,
  detail,
  maxBar,
  isWinner,
}: {
  label: string;
  taxable: number;
  regime: Regime;
  detail: { totalTax: number; surcharge: number; cess: number };
  maxBar: number;
  isWinner: boolean;
}) {
  const rows = slabBreakdown(taxable, regime);
  return (
    <div className="wbar-row">
      <span className="wl">{label}</span>
      <div className="wtrack">
        <div className="wstack" role="img" aria-label={`${label} tax ${inrShort(detail.totalTax)}`}>
          {rows.map((x, i) =>
            x.taxForSlab > 0 ? (
              <span
                key={i}
                className="wseg"
                style={{ width: `${(x.taxForSlab / maxBar) * 100}%`, background: colorFor(x.rate) }}
                title={`${x.rate * 100}% → ${inr(x.taxForSlab)}`}
              />
            ) : null,
          )}
          {detail.surcharge > 0 && (
            <span
              className="wseg"
              style={{ width: `${(detail.surcharge / maxBar) * 100}%`, background: "#7c3aed" }}
              title={`surcharge → ${inr(detail.surcharge)}`}
            />
          )}
          {detail.cess > 0 && (
            <span
              className="wseg"
              style={{ width: `${(detail.cess / maxBar) * 100}%`, background: "var(--ink-faint)" }}
              title={`4% cess → ${inr(detail.cess)}`}
            />
          )}
        </div>
      </div>
      <span className="wval">
        {inr(detail.totalTax)}
        {isWinner ? <span className="wintag">CHEAPER</span> : null}
      </span>
    </div>
  );
}

/** One improvement-move card. */
function Move({
  cls,
  icon,
  title,
  save,
  saveSub,
  children,
}: {
  cls?: string;
  icon: string;
  title: string;
  save: string;
  saveSub: string;
  children: React.ReactNode;
}) {
  return (
    <div className={`move${cls ? ` ${cls}` : ""}`}>
      <div className="mi" aria-hidden="true">
        {icon}
      </div>
      <div>
        <div className="mt">{title}</div>
        <div className="mb">{children}</div>
      </div>
      <div className="save">
        {save}
        {saveSub ? <small>{saveSub}</small> : null}
      </div>
    </div>
  );
}
