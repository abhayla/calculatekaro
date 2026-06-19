import { useMemo, useState } from "react";
import {
  computeTax,
  decomposeCTC,
  leverCaps,
  optimize,
  detectRebateCliff,
  generateHRMemo,
  DEFAULT_INPUTS,
  type Inputs,
  type Regime,
} from "../lib/ctc-tax";
import { inr, inrShort } from "../lib/format";

interface CtcCalculatorProps {
  onNavigate: (view: string) => void;
}

type Mode = "opt" | "exp";

/** The four Explore sliders the user can dial down from optimal. Each is clamped
 *  to its statutory cap; dialing one down only ever increases taxable income.
 *  `null` means the user has not touched the lever yet → it sits at its cap. */
interface ExploreLevers {
  nps: number | null;
  hra: number | null;
  sec80C: number | null;
  sec80D: number | null;
}

const inrLakh = (n: number): string => {
  const l = n / 100_000;
  return `₹${Number.isInteger(l) ? l : l.toFixed(1)} lakh`;
};

const lakhVal = (n: number): string => (n / 100_000).toFixed(2);

/**
 * Salary & Tax Optimizer view (H2 progressive design), wired to ctc-tax.ts.
 * No tax math lives here — every figure comes from optimize/computeTax/leverCaps.
 */
export function CtcCalculator({ onNavigate }: CtcCalculatorProps) {
  const [ctc, setCtc] = useState(2_400_000);
  const [rent, setRent] = useState(true);
  const [metro, setMetro] = useState(true);
  const [employerNps, setEmployerNps] = useState(true);
  const [mode, setMode] = useState<Mode>("opt");

  const inputs: Inputs = useMemo(
    () => ({
      ...DEFAULT_INPUTS,
      annualRent: rent ? DEFAULT_INPUTS.annualRent : 0,
      metro,
      salaried: true,
      employerNps,
    }),
    [rent, metro, employerNps],
  );

  const decomp = useMemo(() => decomposeCTC(ctc, inputs), [ctc, inputs]);
  const result = useMemo(() => optimize(ctc, inputs), [ctc, inputs]);
  const winRegime = result.winningRegime;

  const caps = useMemo(
    () =>
      leverCaps(decomp.basic, winRegime, {
        hraComponent: decomp.hra,
        annualRent: inputs.annualRent,
        metro: inputs.metro,
      }),
    [decomp.basic, decomp.hra, winRegime, inputs.annualRent, inputs.metro],
  );

  // Gross taxable base (employee EPF is itself an 80C limb in old, non-deductible
  // in new) — the same base optimize() uses, so derived figures stay consistent.
  const base = decomp.grossSalary;
  const winTax = winRegime === "new" ? result.taxNew : result.taxOld;
  const effRate = base > 0 ? (winTax / base) * 100 : 0;
  const baselineTax = winRegime === "new" ? result.taxNewBaseline : result.taxOldBaseline;
  const baselineRate = base > 0 ? (baselineTax / base) * 100 : 0;

  const alloc = result.allocation;

  // Marginal tax attributable to each engaged lever: remove it from the optimal
  // taxable income, recompute, and diff. Honest per-lever attribution for the
  // "where the savings come from" ranking.
  const optimalTaxable = useMemo(() => {
    const nps = alloc.nps80CCD2;
    const old =
      winRegime === "old"
        ? (alloc.hraExempt ?? 0) +
          (alloc.meal ?? 0) +
          (alloc.sec80C ?? 0) +
          (alloc.sec80CCD1B ?? 0) +
          (alloc.sec80D ?? 0) +
          (alloc.sec24b ?? 0)
        : 0;
    return Math.max(0, base - nps - old);
  }, [alloc, base, winRegime]);

  const marginalSaving = (leverAmount: number): number => {
    if (leverAmount <= 0) return 0;
    const withLever = computeTax(optimalTaxable, winRegime, { salaried: inputs.salaried }).totalTax;
    const withoutLever = computeTax(optimalTaxable + leverAmount, winRegime, {
      salaried: inputs.salaried,
    }).totalTax;
    return Math.max(0, withoutLever - withLever);
  };

  const leverRows = useMemo(() => {
    const rows: Array<{ name: string; why: string; amount: number; saved: number }> = [];
    rows.push({
      name: `Route ${inrShort(alloc.nps80CCD2)} to employer-NPS`,
      why: "80CCD(2) · 14% of Basic · works in both regimes",
      amount: alloc.nps80CCD2,
      saved: marginalSaving(alloc.nps80CCD2),
    });
    if (winRegime === "old") {
      if ((alloc.hraExempt ?? 0) > 0)
        rows.push({
          name: `Claim HRA exemption of ${inrShort(alloc.hraExempt!)}`,
          why: `${metro ? "metro" : "non-metro"} · min(HRA, rent−10% Basic, ${metro ? "50%" : "40%"} Basic)`,
          amount: alloc.hraExempt!,
          saved: marginalSaving(alloc.hraExempt!),
        });
      if ((alloc.sec80C ?? 0) > 0)
        rows.push({
          name: `Fill 80C to ${inrShort(alloc.sec80C!)}`,
          why: "EPF + ELSS + PPF — you're already part way",
          amount: alloc.sec80C!,
          saved: marginalSaving(alloc.sec80C!),
        });
      if ((alloc.sec80CCD1B ?? 0) > 0)
        rows.push({
          name: `Add the extra ${inrShort(alloc.sec80CCD1B!)} NPS — 80CCD(1B)`,
          why: "over and above your 80C limit",
          amount: alloc.sec80CCD1B!,
          saved: marginalSaving(alloc.sec80CCD1B!),
        });
      const mealMed = (alloc.meal ?? 0) + (alloc.sec80D ?? 0);
      if (mealMed > 0)
        rows.push({
          name: "Add meal coupons + 80D medical",
          why: `${inrShort(alloc.meal ?? 0)} meal + ${inrShort(alloc.sec80D ?? 0)} health cover`,
          amount: mealMed,
          saved: marginalSaving(mealMed),
        });
    }
    return rows.sort((a, b) => b.saved - a.saved);
  }, [alloc, winRegime, metro, optimalTaxable, base]);

  const leversEngaged = leverRows.filter((r) => r.amount > 0).length;

  // ---- Explore mode ----
  const exploreCaps = useMemo(
    () => ({
      nps: caps.nps80CCD2,
      hra: caps.hraExempt,
      sec80C: caps.sec80C,
      sec80D: Math.min(caps.sec80D, inputs.medicalPremiumCap),
    }),
    [caps, inputs.medicalPremiumCap],
  );

  const [levers, setLevers] = useState<ExploreLevers>({ nps: null, hra: null, sec80C: null, sec80D: null });

  // Clamp each chosen lever to its current cap (caps move as CTC/regime change);
  // an untouched lever (null) sits at its cap so Explore opens at the optimum.
  const resolve = (chosen: number | null, cap: number) =>
    Math.min(chosen ?? cap, cap);
  const exp = {
    nps: resolve(levers.nps, exploreCaps.nps),
    hra: resolve(levers.hra, exploreCaps.hra),
    sec80C: resolve(levers.sec80C, exploreCaps.sec80C),
    sec80D: resolve(levers.sec80D, exploreCaps.sec80D),
  };

  const exploreTaxable = Math.max(
    0,
    base - exp.nps - (winRegime === "old" ? exp.hra + exp.sec80C + exp.sec80D + (alloc.meal ?? 0) + (alloc.sec80CCD1B ?? 0) + (alloc.sec24b ?? 0) : 0),
  );
  const exploreTax = computeTax(exploreTaxable, winRegime, { salaried: inputs.salaried }).totalTax;
  const exploreSaved = Math.max(0, baselineTax - exploreTax);
  const belowOptimal = Math.max(0, winTax === exploreTax ? 0 : exploreTax - winTax);

  // ---- Regime comparison rows (Section 4) ----
  const sd = { old: 50_000, new: 75_000 };
  const oldDeductions =
    caps.hraExempt + caps.meal + caps.sec80C + caps.sec80CCD1B + Math.min(caps.sec80D, inputs.medicalPremiumCap) + caps.sec24b;

  // ---- Rebate cliff ----
  const newTaxableOptimal = Math.max(0, base - leverCaps(decomp.basic, "new").nps80CCD2);
  const cliff = detectRebateCliff(newTaxableOptimal, "new");

  // ---- HR memo ----
  const memo = useMemo(() => generateHRMemo(result), [result]);
  const [copied, setCopied] = useState(false);
  const copyMemo = () => {
    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(memo).then(
        () => flashCopied(),
        () => flashCopied(),
      );
    } else {
      flashCopied();
    }
  };
  const flashCopied = () => {
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  const onCtcInput = (raw: string) => {
    const n = parseInt(raw.replace(/[^0-9]/g, ""), 10);
    if (!isNaN(n)) setCtc(n);
    else setCtc(0);
  };

  const regimeLabel = winRegime === "new" ? "New regime wins for you" : "Old regime wins for you";

  return (
    <>
      <div className="crumb">
        <button onClick={() => onNavigate("home")}>Calculators</button> › Salary Optimizer
      </div>

      <header className="topbar">
        <div className="brand">
          <div className="logo" aria-hidden="true">
            🧾
          </div>
          <div>
            <h1>Salary &amp; Tax Optimizer (India)</h1>
            <p>
              Your <b>tax-optimal CTC structure</b> + an HR-ready memo — India, FY25-26
            </p>
          </div>
        </div>
        <div className="head-pills">
          <span className="ctx-pill">🇮🇳 INR · salaried</span>
          <span className="ctx-pill" data-testid="pill-regime">
            {winRegime === "new" ? "New regime · auto-pick" : "Old regime · auto-pick"}
          </span>
          <span className="live">
            <span className="dot"></span> Live
          </span>
        </div>
      </header>

      <main className="main">
        {/* 1 · Quick start */}
        <details className="sec" open>
          <summary className="sec-sum">
            1 · Quick start
            <span className="sectag">salary + 3 quick questions</span>
            <span className="caret">▾</span>
          </summary>
          <div className="sec-body">
            <div className="qs-grid">
              <div className="field">
                <label htmlFor="ctc">
                  Your annual gross CTC <span className="hint">offer / appraisal letter</span>
                </label>
                <div className="input-wrap">
                  <span className="sym">₹</span>
                  <input
                    id="ctc"
                    className="num"
                    type="text"
                    inputMode="numeric"
                    aria-label="Annual gross CTC"
                    value={ctc.toLocaleString("en-IN")}
                    onChange={(e) => onCtcInput(e.target.value)}
                  />
                  <span className="suffix">per year</span>
                </div>
                <div className="note">
                  That's <b>{inrLakh(ctc)}</b> a year. No login, nothing saved.
                </div>
              </div>

              <div>
                <div className="sub-label">Your situation</div>
                <div className="pill-rows">
                  <div className="pill-row">
                    <span className="prl">Do you pay rent?</span>
                    <div className="choice-grid">
                      <button
                        type="button"
                        className={`choice ${rent ? "on" : ""}`}
                        aria-pressed={rent}
                        onClick={() => setRent(true)}
                      >
                        🏠 Yes, I rent<span className="csm">unlocks HRA</span>
                      </button>
                      <button
                        type="button"
                        className={`choice ${!rent ? "on" : ""}`}
                        aria-pressed={!rent}
                        onClick={() => setRent(false)}
                      >
                        🔑 No / own home<span className="csm">NPS leads</span>
                      </button>
                    </div>
                  </div>
                  <div className="pill-row">
                    <span className="prl">Which city?</span>
                    <div className="choice-grid">
                      <button
                        type="button"
                        className={`choice ${metro ? "on" : ""}`}
                        aria-pressed={metro}
                        onClick={() => setMetro(true)}
                      >
                        🌆 Metro<span className="csm">50% HRA</span>
                      </button>
                      <button
                        type="button"
                        className={`choice ${!metro ? "on" : ""}`}
                        aria-pressed={!metro}
                        onClick={() => setMetro(false)}
                      >
                        🏙️ Non-metro<span className="csm">40% HRA</span>
                      </button>
                    </div>
                  </div>
                  <div className="pill-row">
                    <span className="prl">Employer NPS (80CCD-2)?</span>
                    <div className="choice-grid">
                      <button
                        type="button"
                        className={`choice ${employerNps ? "on" : ""}`}
                        aria-pressed={employerNps}
                        onClick={() => setEmployerNps(true)}
                      >
                        ✅ Yes<span className="csm">biggest new-regime lever</span>
                      </button>
                      <button
                        type="button"
                        className={`choice ${!employerNps ? "on" : ""}`}
                        aria-pressed={!employerNps}
                        onClick={() => setEmployerNps(false)}
                      >
                        ❓ Not sure<span className="csm">we'll suggest asking</span>
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </details>

        {/* 2 · Your optimal structure */}
        <details className="sec" open>
          <summary className="sec-sum">
            2 · Your optimal structure
            <span className="sectag">max legal tax saving</span>
            <span className="caret">▾</span>
          </summary>
          <div className="sec-body">
            <div className="regime-badge" data-testid="regime-badge">
              ✓ {regimeLabel}
            </div>

            <div className="kpis">
              <div className="kpi k-save">
                <span className="kbadge win">BEST</span>
                <div className="klabel">Tax saved / yr</div>
                <div className="kval num" data-testid="kpi-saved">
                  {inr(result.taxSaved)}
                </div>
                <div className="ksub">vs an unstructured CTC</div>
              </div>
              <div className="kpi k-win">
                <div className="klabel">Take-home / yr</div>
                <div className="kval num">{inrShort(decomp.takeHome - winTax)}</div>
                <div className="ksub">after income tax + EPF + PT</div>
              </div>
              <div className="kpi k-emi">
                <div className="klabel">Effective tax rate</div>
                <div className="kval num">{effRate.toFixed(1)}%</div>
                <div className="ksub">down from {baselineRate.toFixed(1)}%</div>
              </div>
              <div className="kpi k-int">
                <div className="klabel">Levers engaged</div>
                <div className="kval num">{leversEngaged} of 7</div>
                <div className="ksub">each filled to its cap</div>
              </div>
            </div>

            <div className="levers-title">Route your CTC like this</div>
            {leverRows.map((l) => (
              <div className="lever" key={l.name}>
                <div className="lcheck">✓</div>
                <div className="ltext">
                  <div className="lname">{l.name}</div>
                  <div className="lwhy">{l.why}</div>
                </div>
                <div className="lsave">save {inrShort(l.saved)}</div>
              </div>
            ))}
          </div>
        </details>

        {/* 3 · Levers & deductions */}
        <details className="sec" open>
          <summary className="sec-sum">
            3 · Levers &amp; deductions
            <span className="sectag v">10 levers · statutory caps enforced</span>
            <span className="caret">▾</span>
          </summary>
          <div className="sec-body">
            <div className="modebar" role="tablist">
              <button
                type="button"
                className={mode === "opt" ? "on" : ""}
                aria-pressed={mode === "opt"}
                onClick={() => setMode("opt")}
              >
                ⚡ Optimize
              </button>
              <button
                type="button"
                className={mode === "exp" ? "on" : ""}
                aria-pressed={mode === "exp"}
                onClick={() => setMode("exp")}
              >
                🎚️ Explore
              </button>
            </div>

            {mode === "opt" ? (
              <div data-testid="pane-opt">
                <div className="opt-grid">
                  <OptLever name="Employer NPS · 80CCD(2)" value={inrShort(caps.nps80CCD2)} cap="filled to cap 14% of Basic · both regimes" />
                  <OptLever
                    name="HRA exemption"
                    value={winRegime === "old" && caps.hraExempt > 0 ? inrShort(caps.hraExempt) : "n/a"}
                    cap="capped at min(HRA, rent−10%, 50% Basic)"
                    off={!(winRegime === "old" && caps.hraExempt > 0)}
                  />
                  <OptLever name="80C" value={caps.sec80C > 0 ? inrShort(caps.sec80C) : "n/a"} cap="filled to cap ₹1.5L · EPF+ELSS+PPF" off={caps.sec80C === 0} />
                  <OptLever name="80CCD(1B) extra NPS" value={caps.sec80CCD1B > 0 ? inrShort(caps.sec80CCD1B) : "n/a"} cap="filled to cap ₹50k · over 80C" off={caps.sec80CCD1B === 0} />
                  <OptLever name="80D medical" value={caps.sec80D > 0 ? inrShort(Math.min(caps.sec80D, inputs.medicalPremiumCap)) : "n/a"} cap="filled to cap ₹50k self+parents" off={caps.sec80D === 0} />
                  <OptLever name="Meal coupons" value={caps.meal > 0 ? inrShort(caps.meal) : "n/a"} cap="filled to cap ₹26,400/yr · ₹50/meal" off={caps.meal === 0} />
                  <OptLever name="§24b home-loan interest" value="n/a" cap="cap ₹2L · you don't have a home loan" off />
                  <OptLever name="Standard deduction" value={inrShort(winRegime === "new" ? sd.new : sd.old)} cap="auto · ₹50k old / ₹75k new" />
                </div>
                <div className="chart-note">
                  ⚡ Optimize fills every eligible lever to its <b>statutory cap</b> — provably the maximum legal saving.
                  Switch to <b>Explore</b> to dial any lever down and see the live trade-off.
                </div>
              </div>
            ) : (
              <div data-testid="pane-exp">
                <div className="live-num">
                  <div className="ln-label">Tax saved with your tweaks</div>
                  <div className="ln-big num" data-testid="explore-saved">
                    {inr(exploreSaved)}
                  </div>
                  {belowOptimal < 500 ? (
                    <div className="below optimal">🎉 You're at the optimum</div>
                  ) : (
                    <div className="below">You're {inr(belowOptimal)} below optimal</div>
                  )}
                </div>
                <div className="slider-grid">
                  <ExploreSlider
                    name="Employer NPS · 80CCD(2)"
                    cap={`Cap: 14% of Basic ≈ ${inrShort(exploreCaps.nps)}`}
                    valueLabel={`₹${lakhVal(exp.nps)}L`}
                    value={exp.nps}
                    max={Math.max(1, Math.round(exploreCaps.nps))}
                    atCap={exp.nps >= exploreCaps.nps}
                    onChange={(v) => setLevers((p) => ({ ...p, nps: v }))}
                  />
                  <ExploreSlider
                    name="Rent claimed for HRA"
                    cap="Exemption capped at min(HRA, rent−10% Basic, 50% Basic)"
                    valueLabel={`₹${lakhVal(exp.hra)}L`}
                    value={exp.hra}
                    max={Math.max(1, Math.round(exploreCaps.hra))}
                    atCap={exp.hra >= exploreCaps.hra}
                    disabled={exploreCaps.hra <= 0}
                    onChange={(v) => setLevers((p) => ({ ...p, hra: v }))}
                  />
                  <ExploreSlider
                    name="80C investments"
                    cap="Cap: ₹1.50L (EPF + ELSS + PPF + …)"
                    valueLabel={`₹${lakhVal(exp.sec80C)}L`}
                    value={exp.sec80C}
                    max={Math.max(1, Math.round(exploreCaps.sec80C))}
                    atCap={exp.sec80C >= exploreCaps.sec80C}
                    disabled={exploreCaps.sec80C <= 0}
                    onChange={(v) => setLevers((p) => ({ ...p, sec80C: v }))}
                  />
                  <ExploreSlider
                    name="80D health cover"
                    cap="Cap: ₹25k self + ₹25k parents"
                    valueLabel={`₹${lakhVal(exp.sec80D)}L`}
                    value={exp.sec80D}
                    max={Math.max(1, Math.round(exploreCaps.sec80D))}
                    atCap={exp.sec80D >= exploreCaps.sec80D}
                    disabled={exploreCaps.sec80D <= 0}
                    onChange={(v) => setLevers((p) => ({ ...p, sec80D: v }))}
                  />
                </div>
                <div className="chart-note">
                  🎚️ Every slider is clamped to its legal cap — you can dial a lever <b>down</b> from optimal, but
                  never enter an illegal value.
                </div>
              </div>
            )}
          </div>
        </details>

        {/* 4 · Old vs New regime */}
        <details className="sec" open>
          <summary className="sec-sum">
            4 · Old vs New regime
            <span className="sectag">side-by-side · winner picked</span>
            <span className="caret">▾</span>
          </summary>
          <div className="sec-body table-scroll">
            <table className="bd">
              <thead>
                <tr>
                  <th>On your {inrShort(ctc)} CTC</th>
                  <th className="h-old">
                    <span className="sc-pill">Old regime</span>
                  </th>
                  <th className="h-new">
                    <span className="sc-pill">New regime</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                <RegimeRow label="Gross salary income" old={inr(base)} neu={inr(base)} win={winRegime} />
                <RegimeRow label="Standard deduction" old={inr(sd.old)} neu={inr(sd.new)} win={winRegime} />
                <RegimeRow
                  label="HRA + 80C + 80CCD(1B) + 80D + meal"
                  old={oldDeductions > 0 ? inr(oldDeductions) : <span className="na">— none</span>}
                  neu={<span className="na">— not available</span>}
                  win={winRegime}
                />
                <RegimeRow
                  label="Employer NPS · 80CCD(2)"
                  old={inr(caps.nps80CCD2)}
                  neu={inr(leverCaps(decomp.basic, "new").nps80CCD2)}
                  win={winRegime}
                />
                <RegimeRow
                  label="Income tax + 4% cess"
                  old={inr(result.taxOld)}
                  neu={inr(result.taxNew)}
                  win={winRegime}
                  net
                  winBadge
                />
              </tbody>
            </table>
            <div className="chart-note">
              {winRegime === "old" ? (
                <>
                  For <b>this profile</b>, the old-regime levers (HRA + 80C + 80D) outweigh the new regime's lower
                  slabs — Old wins by <b className="save-c">{inr(Math.abs(result.taxNew - result.taxOld))}</b>.
                </>
              ) : (
                <>
                  For <b>this profile</b>, the new regime's lower slabs + ₹75k standard deduction beat the
                  old-regime levers — New wins by{" "}
                  <b className="save-c">{inr(Math.abs(result.taxNew - result.taxOld))}</b>.
                </>
              )}{" "}
              Flip the levers in Section 3 and the crossover can move.
            </div>
          </div>
        </details>

        {/* 5 · Where the savings come from */}
        <details className="sec" open>
          <summary className="sec-sum">
            5 · Where the savings come from
            <span className="sectag v">ranked by tax saved</span>
            <span className="caret">▾</span>
          </summary>
          <div className="sec-body">
            {(() => {
              const ranked = leverRows.filter((r) => r.saved > 0);
              const top = ranked.length > 0 ? ranked[0].saved : 1;
              const colors = ["var(--emerald)", "var(--indigo)", "var(--violet)", "var(--coral)", "var(--amber)"];
              return (
                <>
                  {ranked.map((r, i) => {
                    const w = Math.max(12, (r.saved / top) * 100);
                    return (
                      <div className="rankrow" key={r.name}>
                        <div className="rlabel">
                          <span className="sw" style={{ background: colors[i % colors.length] }}></span>
                          {r.name.replace(/^(Route|Claim|Fill|Add) /, "")}
                        </div>
                        <div className="rbar-track">
                          <div
                            className={`rbar num ${i === 0 ? "win" : ""}`}
                            style={{ width: `${w}%`, background: colors[i % colors.length] }}
                          >
                            {inrShort(r.saved)}
                            {i === 0 ? <span className="wintag">TOP</span> : null}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                  <div className="chart-note">
                    Total annual saving across all levers: <b>{inr(result.taxSaved)}</b>.
                  </div>
                </>
              );
            })()}
          </div>
        </details>

        {/* Rebate-cliff callout */}
        <div className="sec" style={{ padding: "18px 20px" }} data-testid="cliff-callout">
          <div className="warn">
            <span className="wico">⚠️</span>
            <div>
              <div className="wtitle">
                Watch the ₹12.75L rebate cliff (New regime){cliff ? " — you're near it" : ""}
              </div>
              <div className="wbody">
                Under the <b>New regime</b>, a salaried taxpayer pays <b>zero tax up to ₹12.75L</b> (₹12L rebate
                threshold + ₹75k standard deduction). Just past it, <b>§87A marginal relief</b> kicks in: in the
                <b> ₹12L–₹12.7L taxable band</b> every extra ₹1 of income is taxed at <b>~100%</b> (your tax can't
                exceed the amount you went over ₹12L by). So structuring taxable income to stay under ₹12L is
                worth it — above ~₹12.7L the normal slabs resume.
              </div>
            </div>
          </div>
        </div>

        {/* 6 · HR memo */}
        <details className="sec" open>
          <summary className="sec-sum">
            6 · HR memo
            <span className="sectag v">copy &amp; send to payroll</span>
            <span className="caret">▾</span>
          </summary>
          <div className="sec-body">
            <div className="memo-card">
              <div className="memo-top">
                <div className="mt-title">📋 Your HR restructuring memo</div>
                <button
                  type="button"
                  className={`copy-btn ${copied ? "copied" : ""}`}
                  onClick={copyMemo}
                >
                  {copied ? "✓ Copied" : "Copy"}
                </button>
              </div>
              <div className="memo-body" data-testid="memo-body">
                {memo}
              </div>
            </div>
          </div>
        </details>
      </main>

      <div className="foot">
        <span className="stamp">🔒 Planning-grade estimates, India FY2025-26. Not tax advice.</span>
      </div>
    </>
  );
}

function OptLever({
  name,
  value,
  cap,
  off,
}: {
  name: string;
  value: string;
  cap: string;
  off?: boolean;
}) {
  return (
    <div className={`opt-lev ${off ? "off" : ""}`}>
      <div className="ol-top">
        <span className="ol-name">{name}</span>
        <span className="ol-val">{value}</span>
      </div>
      <div className="ol-cap">{cap}</div>
    </div>
  );
}

function ExploreSlider({
  name,
  cap,
  valueLabel,
  value,
  max,
  atCap,
  disabled,
  onChange,
}: {
  name: string;
  cap: string;
  valueLabel: string;
  value: number;
  max: number;
  atCap: boolean;
  disabled?: boolean;
  onChange: (v: number) => void;
}) {
  return (
    <div className="slider-block">
      <div className="slider-top">
        <span className="sl-name">{name}</span>
        <span className="sl-val">{valueLabel}</span>
      </div>
      <div className="slider-cap">{cap}</div>
      <input
        type="range"
        aria-label={name}
        min={0}
        max={max}
        step={1000}
        value={Math.min(value, max)}
        disabled={disabled}
        onChange={(e) => onChange(Number(e.target.value))}
      />
      <div className={`cap-hit ${atCap && !disabled ? "show" : ""}`}>⛔ Statutory max — can't go higher.</div>
    </div>
  );
}

function RegimeRow({
  label,
  old,
  neu,
  win,
  net,
  winBadge,
}: {
  label: string;
  old: React.ReactNode;
  neu: React.ReactNode;
  win: Regime;
  net?: boolean;
  winBadge?: boolean;
}) {
  const oldWins = win === "old";
  return (
    <tr className={net ? "net" : ""}>
      <td>{label}</td>
      <td className={oldWins ? "winner-col" : ""}>
        {old}
        {winBadge && oldWins ? <span className="winbadge">WINS</span> : null}
      </td>
      <td className={!oldWins ? "winner-col" : ""}>
        {neu}
        {winBadge && !oldWins ? <span className="winbadge">WINS</span> : null}
      </td>
    </tr>
  );
}
