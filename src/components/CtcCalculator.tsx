import { useMemo, useState } from "react";
import {
  computeTax,
  decomposeCTC,
  optimize,
  explainLevers,
  DEFAULT_INPUTS,
  STANDARD_DEDUCTION,
  type Inputs,
  type IntakeAnswers,
  type LeverCard,
} from "../lib/ctc-tax";
import { inr } from "../lib/format";

interface CtcCalculatorProps {
  onNavigate: (view: string) => void;
}

/** Format an annual ₹ figure as a per-month string for the take-home headline. */
const inrMonth = (annual: number): string => `${inr(annual / 12)}`;

/**
 * Salary & Tax Optimizer — R4 "novice-first" view.
 *
 * EXPLAIN-DON'T-BLOCK: built for a fresh-graduate user with zero tax knowledge.
 * Every inactive lever is a friendly teaching card (never red); the plain-English
 * answer comes first; the full expert lever-map sits behind a progressive-
 * disclosure toggle. ALL tax figures come from ctc-tax.ts — no tax math here.
 */
export function CtcCalculator({ onNavigate }: CtcCalculatorProps) {
  const [ctc, setCtc] = useState(1_400_000);
  const [answers, setAnswers] = useState<IntakeAnswers>({
    payRent: false,
    homeLoan: false,
    invests: false,
    employerNps: true,
  });
  const [rentAmt, setRentAmt] = useState(240_000);
  const [showExpert, setShowExpert] = useState(false);

  const inputs: Inputs = useMemo(
    () => ({
      ...DEFAULT_INPUTS,
      annualRent: answers.payRent ? rentAmt : 0,
      salaried: true,
      employerNps: answers.employerNps,
    }),
    [answers.payRent, answers.employerNps, rentAmt],
  );

  const decomp = useMemo(() => decomposeCTC(ctc, inputs), [ctc, inputs]);
  // Answer-aware: the engine restricts old-regime deductions to the levers the
  // user actually has, so result.taxOld is the HONEST old tax (not max-everything).
  // This is the single source of truth for every old-tax figure the view prints.
  const result = useMemo(() => optimize(ctc, inputs, answers), [ctc, inputs, answers]);
  const cards = useMemo(
    () => explainLevers(answers, decomp, result, inputs),
    [answers, decomp, result, inputs],
  );

  const winRegime = result.winningRegime;
  const newWins = winRegime === "new";
  const winName = newWins ? "New regime" : "Old regime";
  const winTax = newWins ? result.taxNew : result.taxOld;

  // An empty / zero CTC has no real take-home; the only "cash flow" left is the
  // statutory professional-tax deduction, which would render a misleading
  // negative take-home (−₹200/mo). Treat it as "nothing entered yet" instead.
  const emptyCtc = ctc <= 0;

  // Monthly take-home: gross less employee EPF, PT and the winning regime's tax.
  // Clamped to ₹0 for an empty CTC so the headline never shows a negative figure.
  const monthlyTakeHome = emptyCtc ? 0 : (decomp.takeHome - winTax) / 12;

  // NPS figures (the star move) — straight from the engine allocation, no hardcoding.
  const npsAmt = result.allocation.nps80CCD2;
  const npsSave = Math.max(0, result.taxNewBaseline - result.taxNew);

  // The "Ask HR about NPS" tile is only shown when the lever is actually actionable,
  // matching its own state: either the employer NPS is OFF (so the move is to ask HR
  // to enable it) OR it is ON and still yields a real saving. When NPS is already on
  // and saves nothing (e.g. tax is already nil), there is nothing to do — hide it.
  const npsActionable = !emptyCtc && (!answers.employerNps || npsSave > 0);

  const setAnswer = <K extends keyof IntakeAnswers>(key: K, value: IntakeAnswers[K]) =>
    setAnswers((prev) => ({ ...prev, [key]: value }));

  const cleanResult = !answers.payRent && !answers.homeLoan && !answers.invests;

  // ---- Expert surface: regime build-up + lever map, ALL from result.allocation.
  // Every old-regime figure is read from the engine's answer-aware allocation, so
  // the per-lever rows below provably sum (with SD + NPS) to result.taxOld — the
  // same bottom line the table prints. No parallel old-tax reconstruction here.
  const expert = useMemo(() => {
    const base = decomp.grossSalary;
    const sd = STANDARD_DEDUCTION;
    const a = result.allocation;

    const hra = a.hraExempt ?? 0;
    const sec80C = a.sec80C ?? 0;
    const sec80CCD1B = a.sec80CCD1B ?? 0;
    const sec80D = a.sec80D ?? 0;
    const sec24b = a.sec24b ?? 0;
    const oldOnly = hra + sec80C + sec80CCD1B + sec80D + sec24b;

    // Recompute the build-up rows on the SAME taxable the engine taxed, so the
    // rebate/cess intermediate rows reconcile to result.taxOld / result.taxNew.
    const oldDetail = computeTax(base - npsAmt - oldOnly, "old", { salaried: true });
    const newDetail = computeTax(base - npsAmt, "new", { salaried: true });

    return {
      base,
      sd,
      npsAmt,
      hra,
      sec80C,
      sec80CCD1B,
      sec80D,
      sec24b,
      oldOnly,
      oldTaxable: oldDetail.taxable,
      newTaxable: newDetail.taxable,
      oldBeforeRebate: oldDetail.baseTax,
      newBeforeRebate: newDetail.baseTax,
      oldRebate: oldDetail.rebate + oldDetail.marginalRelief,
      newRebate: newDetail.rebate + newDetail.marginalRelief,
      oldCess: oldDetail.cess,
      newCess: newDetail.cess,
    };
  }, [decomp, result, npsAmt]);

  return (
    <div className="ctc-r4">
      <div className="crumb">
        <button onClick={() => onNavigate("home")}>Calculators</button> › Salary Optimizer
      </div>

      <header className="topbar">
        <div className="brand">
          <div className="logo" aria-hidden="true">
            ₹
          </div>
          <div>
            <h1>Salary &amp; Tax Optimizer</h1>
            <p>Tax, explained simply · built for your first job · India FY 2025-26</p>
          </div>
        </div>
        <div className="head-pills">
          <span className="ctx-pill">👋 New here? You&rsquo;re in the right place</span>
          <span className="ctx-pill">No jargon</span>
          <span className="live">
            <span className="dot"></span> Live
          </span>
        </div>
      </header>

      <main>
        {/* A — "What's a regime?" explainer (open by default) */}
        <section className="section">
          <details className="card explainer" open>
            <summary>
              <span className="qmk">?</span>
              What&rsquo;s a &ldquo;tax regime&rdquo;? (start here — 20 seconds)
              <span className="caret" aria-hidden="true">
                ▾
              </span>
            </summary>
            <div className="ex-body">
              <p className="ex-lead">
                India has <b>two tax systems</b> — you pay tax under one of them. <b>New</b> = lower rates, no
                paperwork. <b>Old</b> = higher rates, but you can subtract rent, investments and insurance first.{" "}
                <b>We auto-pick the cheaper one for you — you don&rsquo;t have to choose.</b>
              </p>

              <div className="regviz" aria-hidden="true">
                <div className={`door ${newWins ? "lit" : ""}`}>
                  {newWins ? <span className="pick">✓ we picked this</span> : null}
                  <div className="dn">New regime</div>
                  <div className="dd">lower rates · nothing to prove</div>
                </div>
                <div className="vs">vs</div>
                <div className={`door ${!newWins ? "lit" : ""}`}>
                  {!newWins ? <span className="pick">✓ we picked this</span> : null}
                  <div className="dn">Old regime</div>
                  <div className="dd">higher rates · needs rent/invest proofs</div>
                </div>
              </div>

              <div className="regduo">
                <div className="regbox new">
                  <div className="rh">
                    <span className="rpill">NEW</span> Lower rates, zero paperwork
                  </div>
                  <ul>
                    <li>
                      <span className="tk">✓</span> Lower tax rates on every slab
                    </li>
                    <li>
                      <span className="tk">✓</span> No need to save receipts or invest to qualify
                    </li>
                    <li>
                      <span className="tk">✓</span> Best when you&rsquo;re early in your career
                    </li>
                  </ul>
                </div>
                <div className="regbox old">
                  <div className="rh">
                    <span className="rpill">OLD</span> Higher rates, but you can subtract things
                  </div>
                  <ul>
                    <li>
                      <span className="tk">–</span> You subtract rent, investments, insurance first…
                    </li>
                    <li>
                      <span className="tk">–</span> …then pay the higher rates on what&rsquo;s left
                    </li>
                    <li>
                      <span className="tk">–</span> Wins only once those subtractions get big
                    </li>
                  </ul>
                </div>
              </div>

              <div className="autopick">
                <span className="ap-ic">🧮</span>
                <span className="ap-t">
                  This tool calculates your tax <b>both ways</b> and shows you the cheaper one. You never have to
                  pick — just read the answer below.
                </span>
              </div>
            </div>
          </details>
        </section>

        {/* B — HEADLINE ANSWER (plain English, first, big) */}
        <section className="section">
          <div className="card headline" data-testid="headline">
            <div className="hl-kicker">Your answer, in plain English</div>
            <div className="hl-grid">
              <div className="hl-item take">
                <div className="hl-l">Your take-home</div>
                <div className="hl-v num" data-testid="hl-take">
                  {emptyCtc ? (
                    <>
                      ₹0<span className="u">/mo</span>
                    </>
                  ) : (
                    <>
                      {inrMonth(monthlyTakeHome)}
                      <span className="u">/mo</span>
                    </>
                  )}
                </div>
                <div className="hl-s">
                  {emptyCtc
                    ? "enter your annual salary above to see your monthly take-home"
                    : "money that actually reaches your bank each month, after tax"}
                </div>
              </div>
              <div className="hl-item best">
                <div className="hl-l">Best tax system</div>
                <div className="hl-v small" data-testid="hl-best">
                  {winName}
                </div>
                <div className="hl-s">
                  auto-picked — it&rsquo;s cheaper for you. You pay <b>{inr(winTax)}</b> tax.
                </div>
              </div>
              {npsActionable && (
                <div className="hl-item move" data-testid="nps-tile">
                  <div className="hl-l">One thing to do</div>
                  <div className="hl-v small">Ask HR about NPS</div>
                  <div className="hl-s">
                    a retirement contribution your employer can route — it cuts your tax by{" "}
                    <b>{answers.employerNps && npsSave > 0 ? `${inr(npsSave)}/yr` : "ask HR to set it up"}</b>
                  </div>
                </div>
              )}
            </div>
            <p className="hl-plain" data-testid="hl-plain">
              {emptyCtc ? (
                <>Enter your annual salary above and we&rsquo;ll show your take-home, the cheaper tax system, and the one move worth making.</>
              ) : (
              <>
              In short: you take home about <b>{inrMonth(monthlyTakeHome)} a month</b>. The <b>{winName}</b> is
              cheaper for you, so we&rsquo;ve picked it
              {winTax === 0 ? (
                <>
                  {" "}
                  — and at this salary the rebate means you owe <span className="gp">₹0 income tax</span>.
                </>
              ) : (
                <>
                  , and you pay <b>{inr(winTax)}</b> tax for the year.
                </>
              )}{" "}
              {answers.employerNps && npsSave > 0 ? (
                <>
                  The single move worth making is asking HR to set up an{" "}
                  <span className="term" tabIndex={0}>
                    NPS contribution
                    <span className="tt">
                      <b>Company NPS (retirement)</b> — your employer puts up to 14% of your Basic pay into a
                      pension account. It lowers your taxable income in <b>both</b> tax systems.
                    </span>
                  </span>
                  , which would save you about <span className="gp">{inr(npsSave)} a year</span>.
                </>
              ) : !answers.employerNps ? (
                <>
                  Worth doing: <b>ask HR whether they offer a company NPS contribution</b> — it&rsquo;s the one break
                  that helps in the New regime.
                </>
              ) : (
                <>At this salary your tax is already nil, so there&rsquo;s nothing urgent to change.</>
              )}
              </>
              )}
            </p>
          </div>
        </section>

        {/* C — QUESTION-DRIVEN INTAKE */}
        <section className="section">
          <div className="sec-head">
            <span className="sec-num">1</span>
            <div>
              <h2>A few quick questions</h2>
              <p>
                Answer honestly — we only show you the tax breaks that actually apply to your life. No wrong
                answers.
              </p>
            </div>
          </div>
          <div className="card intake-card">
            <div className="ctc-field">
              <label htmlFor="ctc">
                What&rsquo;s your annual salary? <span className="hint">your CTC / offer letter number</span>
              </label>
              <div className="input-wrap">
                <span className="sym">₹</span>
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

            <p className="intake-lead">
              Now four yes/no questions.{" "}
              <b>If you&rsquo;re fresh out of college, &ldquo;No&rdquo; to all of them is completely normal</b> — it
              just means your result is nice and simple.
            </p>

            <YesNo
              q="Do you pay rent?"
              sub="i.e. you live in a rented flat / PG and pay rent every month"
              group="rent"
              value={answers.payRent}
              onChange={(v) => setAnswer("payRent", v)}
            >
              {answers.payRent ? (
                <div className="qextra">
                  <span className="qel">Roughly how much rent per year?</span>
                  <span className="miniwrap">
                    <span className="sym">₹</span>
                    <input
                      className="num"
                      aria-label="Annual rent"
                      inputMode="numeric"
                      value={rentAmt.toLocaleString("en-IN")}
                      onChange={(e) => {
                        const n = parseInt(e.target.value.replace(/[^0-9]/g, ""), 10);
                        setRentAmt(Number.isNaN(n) ? 0 : n);
                      }}
                    />
                  </span>
                </div>
              ) : null}
            </YesNo>

            <YesNo
              q="Do you have a home loan?"
              sub="paying EMIs on a house you bought with a bank loan"
              group="loan"
              value={answers.homeLoan}
              onChange={(v) => setAnswer("homeLoan", v)}
            />

            <YesNo
              q="Do you invest in PPF, insurance, or ELSS?"
              sub="tax-saving savings — e.g. a PPF account, a life-insurance premium, or ELSS mutual funds"
              group="invest"
              value={answers.invests}
              onChange={(v) => setAnswer("invests", v)}
            />

            <YesNo
              q="Does your company offer NPS?"
              sub="a retirement contribution your employer can add — check your offer letter or ask HR if unsure"
              group="nps"
              value={answers.employerNps}
              onChange={(v) => setAnswer("employerNps", v)}
            />

            <div className="reassure" data-testid="reassure">
              <span className="ri">🎉</span>
              <span className="rt">
                {cleanResult ? (
                  <>
                    <b>
                      You&rsquo;re early in your career — no rent, loan, or investments yet — so {winName} is best
                      and there&rsquo;s just one move (NPS).
                    </b>{" "}
                    That&rsquo;s completely normal; most tax breaks only start to matter once you rent, invest, or
                    take a home loan. Nothing is hidden from you — the rest simply doesn&rsquo;t apply to you yet.
                  </>
                ) : (
                  <>
                    Good — you&rsquo;ve got a few things going on, so we&rsquo;ve switched on the breaks that apply
                    to you below. We still <b>auto-pick the cheaper regime</b>: right now that&rsquo;s{" "}
                    <b>{winName}</b>.
                  </>
                )}
              </span>
            </div>
          </div>
        </section>

        {/* D — TEACHING CARDS (never red) */}
        <section className="section">
          <div className="sec-head">
            <span className="sec-num">2</span>
            <div>
              <h2>Your tax breaks, explained</h2>
              <p>
                Every &ldquo;break&rdquo; you could use — on or off — in plain words. Off doesn&rsquo;t mean hidden;
                it means it doesn&rsquo;t apply to your situation right now.
              </p>
            </div>
          </div>
          <div className="levers-grid" data-testid="levers-grid">
            {cards.map((c) => (
              <TeachingCard key={c.id} card={c} />
            ))}
          </div>
        </section>

        {/* E — WHY THIS REGIME WON */}
        <section className="section">
          <div className="sec-head">
            <span className="sec-num">3</span>
            <div>
              <h2>Why is {winName} the cheaper choice for you?</h2>
              <p>The honest comparison, in plain numbers — and exactly when that would flip.</p>
            </div>
          </div>
          <div className="card why-card">
            <div className="why-bars">
              {(() => {
                const maxTax = Math.max(result.taxOld, result.taxNew, 1);
                const oldW = Math.max(8, Math.round((result.taxOld / maxTax) * 100));
                const newW = Math.max(8, Math.round((result.taxNew / maxTax) * 100));
                return (
                  <>
                    <div className="wbar-row">
                      <span className="wl">
                        <span className="dt" style={{ background: "var(--coral)" }}></span>Old regime
                      </span>
                      <div className="wbar-track">
                        <div className="wbar old" style={{ width: `${oldW}%` }}>
                          {inr(result.taxOld)}
                          {!newWins ? <span className="wintag">CHEAPER ✓</span> : null}
                        </div>
                      </div>
                    </div>
                    <div className="wbar-row">
                      <span className="wl">
                        <span className="dt" style={{ background: "var(--indigo)" }}></span>New regime
                      </span>
                      <div className="wbar-track">
                        <div className="wbar new" style={{ width: `${newW}%` }}>
                          {inr(result.taxNew)}
                          {newWins ? <span className="wintag">CHEAPER ✓</span> : null}
                        </div>
                      </div>
                    </div>
                  </>
                );
              })()}
            </div>
            <p className="why-text" data-testid="why-text">
              {newWins ? (
                <>
                  Old would tax you <b>{inr(result.taxOld)}</b>, New just <span className="gp">{inr(result.taxNew)}</span>. New wins
                  because your deductions{" "}
                  {cleanResult ? (
                    <>(your only one is company NPS, worth <b>{inr(npsAmt)}</b>) </>
                  ) : null}
                  aren&rsquo;t big enough to beat its lower rates
                  {result.taxNew === 0 ? <> — and at this salary New&rsquo;s rebate wipes the tax out entirely.</> : <>.</>}{" "}
                  Old only starts winning once your rent <i>and</i> investments together get large enough to
                  out-subtract New&rsquo;s lower rates.
                </>
              ) : (
                <>
                  New would tax you <b>{inr(result.taxNew)}</b>, Old just <span className="gp">{inr(result.taxOld)}</span>. Old wins now
                  because your deductions (rent, investments, loan) add up to more than New&rsquo;s lower rates save —
                  so subtracting them first is worth more to you.
                </>
              )}
            </p>
            <div className="crossover">
              <b>Rule of thumb:</b> stay on New until you&rsquo;re claiming a lot of rent <i>and</i> investments
              together. Add a home loan or a big rented flat, change your answers above, and this tool will flip
              the recommendation the moment Old becomes cheaper.
            </div>
          </div>
        </section>

        {/* F — PROGRESSIVE DISCLOSURE: expert surface */}
        <section className="section">
          <div className="card expert-toggle">
            <span className="et-ic">☰</span>
            <div className="et-t">
              <h3>Show full breakdown</h3>
              <p>I know my taxes — show me every lever, both regimes, with caps and tax saved.</p>
            </div>
            <button
              className="et-btn"
              data-testid="expert-toggle"
              aria-expanded={showExpert}
              onClick={() => setShowExpert((v) => !v)}
            >
              {showExpert ? "Hide full breakdown" : "Show full breakdown"} <span className="ec">▾</span>
            </button>
          </div>

          {showExpert ? (
            <div className="expert-panel" data-testid="expert-panel">
              {/* Full lever map */}
              <div className="card levercard">
                <div className="lc-head">
                  <span className="chip">🎚</span>
                  <h3>The Lever Map — all levers × both regimes</h3>
                  <div className="lc-legend">
                    <span className="lg">
                      <span className="tick">✓</span> applies
                    </span>
                    <span className="lg">
                      <span className="cross">✗</span> not available
                    </span>
                    <span className="lg">
                      <span className="tag-both">★ both</span> works in New too
                    </span>
                  </div>
                </div>
                <div className="lc-sub">
                  Nothing hidden. The <b>New regime</b> column shows a muted &ldquo;Old-regime only&rdquo; where a
                  lever doesn&rsquo;t apply — that&rsquo;s normal, not a problem. Figures shown for a {inr(ctc)} CTC.
                </div>
                <div className="table-scroll">
                  <table className="lm">
                    <thead>
                      <tr>
                        <th>Lever</th>
                        <th>Your input</th>
                        <th>
                          <span className="colpill old">OLD</span>
                          <span className="colwin">if old regime</span>
                        </th>
                        <th className="colnew">
                          <span className="colpill new">NEW</span>
                          <span className="colwin">{newWins ? "✓ recommended" : ""}</span>
                        </th>
                        <th>Tax saved</th>
                      </tr>
                    </thead>
                    <tbody>
                      <tr>
                        <td>
                          <span className="lname">Standard deduction</span>
                          <span className="lsec">flat — every salaried person</span>
                        </td>
                        <td className="cell-muted">Auto</td>
                        <td>
                          {inr(expert.sd.old)} <span className="tag-applies">✓</span>
                        </td>
                        <td className="colnew">
                          {inr(expert.sd.new)} <span className="tag-applies">✓</span>
                        </td>
                        <td className="save-c">built in</td>
                      </tr>
                      <LeverMapRow
                        name="NPS employer 80CCD(2)"
                        sec="company NPS — 14% of Basic"
                        star
                        active={answers.employerNps}
                        input={answers.employerNps ? inr(expert.npsAmt) : "No NPS"}
                        old={answers.employerNps ? `${inr(expert.npsAmt)} ✓` : "—"}
                        both
                        saved={npsSave > 0 ? inr(npsSave) : "—"}
                      />
                      <LeverMapRow
                        name="HRA exemption"
                        sec="rent benefit · §10(13A)"
                        active={answers.payRent}
                        input={answers.payRent ? inr(rentAmt) : "No rent"}
                        old={answers.payRent ? `${inr(expert.hra)} ✓` : "₹0 ✗"}
                      />
                      <LeverMapRow
                        name="Section 80C"
                        sec="PPF, ELSS, insurance — cap ₹1.5L"
                        active={answers.invests}
                        input={answers.invests ? "Investing" : "No investments"}
                        old={answers.invests ? `${inr(expert.sec80C)} ✓` : "₹0 ✗"}
                      />
                      <LeverMapRow
                        name="Section 80CCD(1B)"
                        sec="your own NPS top-up — cap ₹50k"
                        active={answers.invests}
                        input={answers.invests ? inr(expert.sec80CCD1B) : "₹0"}
                        old={answers.invests ? `${inr(expert.sec80CCD1B)} ✓` : "₹0 ✗"}
                      />
                      <LeverMapRow
                        name="Section 80D"
                        sec="health insurance — self + parents"
                        active={answers.invests}
                        input={answers.invests ? inr(expert.sec80D) : "₹0"}
                        old={answers.invests ? `${inr(expert.sec80D)} ✓` : "₹0 ✗"}
                      />
                      <LeverMapRow
                        name="Home-loan interest §24b"
                        sec="self-occupied — cap ₹2L"
                        active={answers.homeLoan}
                        input={answers.homeLoan ? inr(expert.sec24b) : "No home loan"}
                        old={answers.homeLoan ? `${inr(expert.sec24b)} ✓` : "₹0 ✗"}
                      />
                      <tr className="subtotal">
                        <td>Tax payable (your answers)</td>
                        <td></td>
                        <td>{inr(result.taxOld)}</td>
                        <td className={`colnew ${newWins ? "win-cell" : ""}`}>
                          {inr(result.taxNew)} {newWins ? "✓" : ""}
                        </td>
                        <td className="save-c">{npsSave > 0 ? inr(npsSave) : "—"}</td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Old vs New build-up */}
              <div className="card cmpcard">
                <h3>
                  <span className="chip">⇄</span> Old vs New — line-by-line tax build-up
                </h3>
                <div className="lc-sub">
                  How each regime arrives at its number, from gross salary down to tax payable. The cheaper column is
                  highlighted.
                </div>
                <div className="table-scroll">
                  <table className="cmp">
                    <thead>
                      <tr>
                        <th>Step</th>
                        <th className={!newWins ? "wincol" : ""}>
                          <span className="colpill old">OLD{!newWins ? " ✓" : ""}</span>
                        </th>
                        <th className={newWins ? "wincol" : ""}>
                          <span className="colpill new">NEW{newWins ? " ✓" : ""}</span>
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      <CmpRow label="Gross salary" sub="CTC − employer EPF & gratuity" newWins={newWins} old={inr(expert.base)} neu={inr(expert.base)} />
                      <CmpRow label="Standard deduction" sub="flat, every salaried person" newWins={newWins} old={`−${inr(expert.sd.old)}`} neu={`−${inr(expert.sd.new)}`} />
                      <CmpRow
                        label="Company NPS 80CCD(2)"
                        sub="14% of Basic — the only break in New"
                        newWins={newWins}
                        old={`−${inr(expert.npsAmt)}`}
                        neu={`−${inr(expert.npsAmt)}`}
                      />
                      <CmpRow
                        label="Old-only breaks"
                        sub="HRA, 80C, 80D… "
                        newWins={newWins}
                        old={`−${inr(expert.oldOnly)}`}
                        neu="—"
                      />
                      <CmpRow label="Taxable income" newWins={newWins} old={inr(expert.oldTaxable)} neu={inr(expert.newTaxable)} />
                      <CmpRow label="Tax before rebate" sub="at each regime's slabs" newWins={newWins} old={inr(expert.oldBeforeRebate)} neu={inr(expert.newBeforeRebate)} />
                      <CmpRow label="§87A rebate / relief" sub="New: full rebate up to ₹12L taxable" newWins={newWins} old={`−${inr(expert.oldRebate)}`} neu={`−${inr(expert.newRebate)}`} />
                      <CmpRow label="+ 4% health & education cess" newWins={newWins} old={`+${inr(expert.oldCess)}`} neu={`+${inr(expert.newCess)}`} />
                      <tr className="total">
                        <td>Tax payable</td>
                        <td className={!newWins ? "wincol" : ""}>
                          {inr(result.taxOld)}
                          {!newWins ? " ✓ cheaper" : ""}
                        </td>
                        <td className={newWins ? "wincol" : ""}>
                          {inr(result.taxNew)}
                          {newWins ? " ✓ cheaper" : ""}
                        </td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          ) : null}
        </section>
      </main>

      <footer className="foot">
        <span className="stamp">🔒 Planning-grade estimates, India FY2025-26. Not tax advice.</span>
      </footer>
    </div>
  );
}

function YesNo({
  q,
  sub,
  group,
  value,
  onChange,
  children,
}: {
  q: string;
  sub: string;
  group: string;
  value: boolean;
  onChange: (v: boolean) => void;
  children?: React.ReactNode;
}) {
  return (
    <div className="qrow">
      <div className="qtext">
        {q}
        <small>{sub}</small>
      </div>
      <div className="yn" data-q={group}>
        <button className={value ? "on" : ""} aria-pressed={value} onClick={() => onChange(true)}>
          Yes
        </button>
        <button className={!value ? "on" : ""} aria-pressed={!value} onClick={() => onChange(false)}>
          No
        </button>
      </div>
      {children}
    </div>
  );
}

function TeachingCard({ card }: { card: LeverCard }) {
  const cls = card.tone === "star" ? "tcard star" : card.tone === "active" ? "tcard on" : "tcard";
  const stateCls = card.appliesIn === "both" && card.active ? "both" : card.active ? "onp" : "off";
  const stateText =
    card.appliesIn === "both" && card.active ? "works in both" : card.active ? "on for you" : "off for you";
  return (
    <div className={cls} data-testid={`tcard-${card.id}`}>
      <div className="tc-h">
        {card.tone === "star" ? "⭐ " : ""}
        {card.label}
        <span className="term" tabIndex={0}>
          <span className="qhint">?</span>
          <span className="tt">
            <b>
              {card.label} — {card.section}
            </b>{" "}
            {card.what}
          </span>
        </span>
        <span className={`tc-state ${stateCls}`}>{stateText}</span>
      </div>
      <div className="tc-line">
        <span className="k">What</span>
        <span>{card.what}</span>
      </div>
      <div className="tc-line">
        <span className="k">Why</span>
        <span>{card.plainReason}</span>
      </div>
      <div className="tc-line">
        <span className="k">You</span>
        <span>{card.whatToDo}</span>
      </div>
    </div>
  );
}

function LeverMapRow({
  name,
  sec,
  active,
  input,
  old,
  star,
  both,
  saved,
}: {
  name: string;
  sec: string;
  active: boolean;
  input: string;
  old: string;
  star?: boolean;
  both?: boolean;
  saved?: string;
}) {
  return (
    <tr className={star ? "row-star" : active ? "" : "row-inactive"}>
      <td>
        <span className="lname">
          {star ? <span className="lstar">★</span> : null}
          {name}
        </span>
        <span className="lsec">{sec}</span>
      </td>
      <td className={active ? "" : "cell-muted"}>{input}</td>
      <td className={active ? "" : "cell-muted"}>{old}</td>
      <td className="colnew">
        {both ? (
          <>
            {input} <span className="tag-both">★ BOTH</span>
          </>
        ) : (
          <span className="tag-old">Old-regime only</span>
        )}
      </td>
      <td className={saved ? "save-c" : "cell-muted"}>{saved ?? "—"}</td>
    </tr>
  );
}

function CmpRow({
  label,
  sub,
  newWins,
  old,
  neu,
}: {
  label: string;
  sub?: string;
  newWins: boolean;
  old: string;
  neu: string;
}) {
  return (
    <tr>
      <td>
        {label}
        {sub ? <small>{sub}</small> : null}
      </td>
      <td className={!newWins ? "wincol" : ""}>{old}</td>
      <td className={newWins ? "wincol" : ""}>{neu}</td>
    </tr>
  );
}
