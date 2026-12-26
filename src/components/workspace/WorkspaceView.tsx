import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { GuideSection } from "../GuideSection";
import { compareResults } from "../../calculators/core/comparison";
import { catalogueByCategory } from "../../lib/catalogue";
import {
  MAX_HORIZON_YEARS,
  MAX_INSTANCES,
  MIN_HORIZON_YEARS,
  addInstance,
  createOwnPageWorkspace,
  createWorkspace,
  effectiveGlobals,
  fundingSourceFor,
  linkInput,
  unlinkInput,
  parseWorkspace,
  removeInstance,
  runWorkspace,
  serializeWorkspace,
  updateInstance,
  type InstanceRun,
  type WorkspaceInstance,
  type WorkspaceState,
} from "../../calculators/core/workspace";
import type { BreakdownItem, InputValue, SeriesField } from "../../calculators/core/types";
import { defaultsFor } from "../../calculators/core/schema-validation";
import { getCalculator } from "../../calculators/core/registry";
import { inr } from "../../lib/format";
import { whatsappShareUrl } from "../../lib/whatsapp-share";
import { monthRowFromIso } from "../../lib/year-month-table";
import { YearMonthTable } from "../YearMonthTable";
import { ComparisonChart, SERIES_COLORS } from "./ComparisonChart";
import { ComparisonTable } from "./ComparisonTable";
import { SchemaForm } from "./SchemaForm";
import { ZerodhaReferralButton } from "../ZerodhaReferralButton";
import { getCalculatorView } from "../../calculators/core/views";
import { TAX_YEAR_CONTEXT } from "../../lib/tax-year";
import { displayComparison } from "../../lib/comparison-display";
import { comparisonForView, type ReadyMadeComparison } from "../../lib/ready-made-comparisons";

const SHARE_PARAM = "w=";
const YEARS_LABEL = "Years to look ahead";
const STARTER_CALCULATORS = ["fd", "sip"];

function initialWorkspace(calculatorId?: string, comparison?: ReadyMadeComparison): WorkspaceState {
  const shared = window.location.hash.startsWith(`#${SHARE_PARAM}`)
    ? parseWorkspace(window.location.hash.slice(SHARE_PARAM.length + 1))
    : null;
  const ownPage = calculatorId !== undefined && getCalculator(calculatorId) !== undefined;
  // On a calculator's own page a shared link only applies if it still contains that calculator.
  if (shared && (!ownPage || shared.instances.some((i) => i.calculatorId === calculatorId))) {
    // A standalone tool lives only on its own page; a link that carries one elsewhere drops it.
    const kept = shared.instances.filter((i) => i.calculatorId === calculatorId || getCalculator(i.calculatorId)?.manifest.standalone !== true);
    return shared.instances.filter((i) => !kept.includes(i)).reduce((s, i) => removeInstance(s, i.instanceId), shared);
  }
  if (comparison) return comparison.build();
  if (ownPage) return createOwnPageWorkspace(calculatorId);
  return STARTER_CALCULATORS.filter((id) => getCalculator(id)).reduce(addInstance, createWorkspace());
}

function formatBreakdown(item: BreakdownItem): string {
  if (typeof item.value === "string") return item.value;
  if (item.format === "inr") return inr(item.value);
  if (item.format === "percent") return `${item.value.toFixed(2)}%`;
  return String(item.value);
}

function HorizonInput({ state, onChange, label }: { state: WorkspaceState; onChange: (s: WorkspaceState) => void; label: string }) {
  const years = state.assumptions.horizonYears;
  const [draft, setDraft] = useState<string | null>(null);
  return (
    <label>
      {label}
      <input
        type="number" min={MIN_HORIZON_YEARS} max={MAX_HORIZON_YEARS} step={1} value={draft ?? (Number.isFinite(years) ? years : "")}
        onBlur={() => setDraft(null)}
        onChange={(e) => {
          setDraft(e.target.value);
          const v = e.target.value === "" ? Number.NaN : Number(e.target.value);
          if (v >= MIN_HORIZON_YEARS && v <= MAX_HORIZON_YEARS) onChange({ ...state, assumptions: { ...state.assumptions, horizonYears: Math.round(v) } });
        }}
      />
    </label>
  );
}

/** On a calculator's own page the number of years sits with the inputs, in plain words; it is the same value as the Workspace horizon. */
function OwnPageHorizon({ state, onChange }: { state: WorkspaceState; onChange: (s: WorkspaceState) => void }) {
  return (
    <section className="ws-card ws-horizon" aria-label={YEARS_LABEL}>
      <HorizonInput state={state} onChange={onChange} label={YEARS_LABEL} />
      <small>Sets the period for the totals and comparison below. A loan or plan length you enter still applies.</small>
    </section>
  );
}

/** Slim bar at the bottom of a phone screen that repeats the page's headline answer, but only while the headline itself is scrolled out of view, so the figure is never on screen twice. */
function AnswerBar({ watch, enabled, years, barWords }: { watch: unknown; enabled: boolean; years: number; barWords?: string }) {
  const [text, setText] = useState<string | null>(null);
  useEffect(() => {
    if (!enabled || typeof IntersectionObserver === "undefined") { setText(null); return; }
    const headline = document.querySelector<HTMLElement>(barWords ? ".ws-results .rv-headline, [aria-label=Comparison] td[data-metric=finalValue]" : ".ws-results .rv-headline");
    if (!headline) { setText(null); return; }
    const words = () => (headline.matches("td") ? `After ${years} ${years === 1 ? "year" : "years"} ${barWords} ${headline.textContent}` : headline.textContent);
    const observer = new IntersectionObserver(([entry]) => setText(entry.isIntersecting ? null : words()), { threshold: 0.6 });
    observer.observe(headline);
    return () => observer.disconnect();
  }, [watch, enabled, years, barWords]);
  return text ? <div className="ws-answerbar" aria-hidden="true" data-testid="answer-bar">{text}</div> : null;
}

function AssumptionsBar({ state, onChange, hideHorizon }: { state: WorkspaceState; onChange: (s: WorkspaceState) => void; hideHorizon?: boolean }) {
  const a = state.assumptions;
  const set = (patch: Partial<typeof a>) => onChange({ ...state, assumptions: { ...a, ...patch } });
  const num = (v: string) => (v === "" ? Number.NaN : Number(v));
  return (
    <section className="ws-card" aria-label="Shared assumptions">
      <h2>Shared assumptions</h2>
      <p className="ws-sub">Set once for every calculator below so comparisons use the same start date and horizon.</p>
      <div className="ws-assume">
        <label>
          Start date
          <input type="date" value={a.startDate} onChange={(e) => e.target.value && set({ startDate: e.target.value })} />
        </label>
        {hideHorizon ? null : <HorizonInput state={state} onChange={onChange} label={YEARS_LABEL} />}
        <label>
          Inflation (% p.a.)
          <input type="number" step={0.1} min={0} max={30} value={a.inflationPct} onChange={(e) => set({ inflationPct: num(e.target.value) || 0 })} />
        </label>
        <label>
          Tax slab (%)
          <input type="number" step={1} min={0} max={45} value={a.taxSlabPct} disabled={!a.taxImpact} onChange={(e) => set({ taxSlabPct: num(e.target.value) || 0 })} />
        </label>
        <label className="ws-check">
          <span>
            <input type="checkbox" checked={a.taxImpact === true} onChange={(e) => set({ taxImpact: e.target.checked })} /> Show tax impact (estimate)
          </span>
          <small>Results are before tax. Switch on to add an after-tax estimate at your slab, new regime.</small>
        </label>
      </div>
    </section>
  );
}

/** One line on a card that can be funded from another card: says whose cashflow it uses and lets the user switch to its own inputs (or back). */
function FundingControl({ instance, state, onChange }: { instance: WorkspaceInstance; state: WorkspaceState; onChange: (s: WorkspaceState) => void }) {
  const field = (getCalculator(instance.calculatorId)?.schema ?? []).find((f): f is SeriesField => f.type === "series");
  const linked = field !== undefined && instance.links?.[field.key] !== undefined;
  const source = useMemo(() => (field && !linked ? fundingSourceFor(state, instance) : undefined), [state, instance, field, linked]);
  if (!field) return null;
  const link = instance.links?.[field.key];
  const linkedName = link ? state.instances.find((i) => i.instanceId === link.fromInstanceId)?.name : undefined;
  if (link && linkedName) {
    return (
      <p className="ws-fund" aria-live="polite" data-testid="funding-linked">
        <span>Funded from <strong>{linkedName}</strong>. The inputs below are not used.</span>
        <button type="button" aria-label={`Use its own inputs for ${instance.name}`} onClick={() => onChange(unlinkInput(state, instance.instanceId, field.key))}>Use its own inputs</button>
      </p>
    );
  }
  if (!source) return null;
  return (
    <p className="ws-fund" aria-live="polite" data-testid="funding-unlinked">
      <span>Using its own inputs.</span>
      <button type="button" aria-label={`Fund ${instance.name} from ${source.name}`} onClick={() => onChange(linkInput(state, instance.instanceId, field.key, source.instanceId))}>Fund from {source.name}</button>
    </p>
  );
}

function InstanceCard({ run, index, state, onChange, removable }: { run: InstanceRun; index: number; state: WorkspaceState; onChange: (s: WorkspaceState) => void; removable: boolean }) {
  const { instance } = run;
  const calc = getCalculator(instance.calculatorId);
  if (!calc) return null;
  const setOverride = (key: "inflationPct" | "taxSlabPct", raw: string) => {
    const overrides = { ...instance.overrides };
    if (raw === "") delete overrides[key];
    else overrides[key] = Number(raw);
    onChange(updateInstance(state, instance.instanceId, { overrides }));
  };
  return (
    <article className="ws-card ws-inst" aria-label={instance.name} style={{ borderTopColor: SERIES_COLORS[index % SERIES_COLORS.length] }}>
      <header>
        <span aria-hidden="true">{calc.manifest.icon}</span>
        <h2 className="ws-name">{instance.name}</h2>
        {removable ? (
          <button type="button" className="ws-x" aria-label={`Remove ${instance.name}`} onClick={() => onChange(removeInstance(state, instance.instanceId))}>
            ×
          </button>
        ) : null}
      </header>
      <FundingControl instance={instance} state={state} onChange={onChange} />
      <SchemaForm
        schema={calc.schema}
        values={{ ...defaultsFor(calc.schema), ...instance.inputs }}
        errors={run.errors}
        idPrefix={instance.instanceId}
        onChange={(key: string, value: InputValue) =>
          onChange(updateInstance(state, instance.instanceId, { inputs: { ...instance.inputs, [key]: value } }))
        }
      />
      {calc.manifest.standalone ? null : (
        <details className="ws-override">
          <summary>Override shared assumptions</summary>
          <label>
            Inflation %
            <input type="number" step={0.1} placeholder={String(state.assumptions.inflationPct)} value={instance.overrides.inflationPct ?? ""} onChange={(e) => setOverride("inflationPct", e.target.value)} />
          </label>
          <label>
            Tax slab %
            <input type="number" step={1} placeholder={String(state.assumptions.taxSlabPct)} value={instance.overrides.taxSlabPct ?? ""} onChange={(e) => setOverride("taxSlabPct", e.target.value)} />
          </label>
  </details>
      )}
      {run.result && !getCalculatorView(instance.calculatorId) ? (
        <>
          <dl className="ws-breakdown">
            {run.result.breakdown.map((b) => (
              <div key={b.key} title={b.note}>
                <dt>{b.label}</dt>
                <dd>{formatBreakdown(b)}</dd>
              </div>
            ))}
          </dl>
          {run.result.warnings.map((w) => (
            <p className="ws-warn" key={w}>⚠ {w}</p>
          ))}
        </>
      ) : null}
    </article>
  );
}

/** The same text the build writes into the static page, so people and no-JS crawlers read one thing. */
function ComparisonAbout({ page }: { page: ReadyMadeComparison["page"] }) {
  return (
    <section className="ws-card ws-about" aria-label="About this comparison">
      <p>{page.intro}</p>
      <h2>What this compares</h2>
      <ul>{(page.highlights ?? []).map((h) => <li key={h}>{h}</li>)}</ul>
      {(page.body ?? []).map((p) => <p key={p}>{p}</p>)}
      {(page.faq ?? []).map((f) => (
        <div key={f.q}>
          <h2>{f.q}</h2>
          <p>{f.a}</p>
        </div>
      ))}
      {page.related?.length ? (
        <>
          <h2>Related calculators</h2>
          <ul>{page.related.map((l) => <li key={l.href}><a href={l.href}>{l.text}</a></li>)}</ul>
        </>
      ) : null}
    </section>
  );
}

interface WorkspaceViewProps {
  /** Set on a calculator's own page: the Workspace opens with just that calculator and its name as the heading. */
  calculatorId?: string;
  /** Set on a ready-made comparison's own page: the Workspace opens with its declared cards and shows its page text. */
  comparisonView?: string;
  onNavigate?: (view: string) => void;
}

/** Workspace: add any registered calculators, set shared assumptions once, compare side by side. */
export function WorkspaceView({ calculatorId, comparisonView, onNavigate }: WorkspaceViewProps = {}) {
  const readyMade = comparisonView ? comparisonForView(comparisonView) : undefined;
  const own = calculatorId ? getCalculator(calculatorId) : undefined;
  /** A standalone tool's own page is just its form and result: no shared assumptions, picker or comparison. */
  const ownStandalone = own?.manifest.standalone === true;
  const [state, setState] = useState<WorkspaceState>(() => initialWorkspace(calculatorId, readyMade));
  const [copied, setCopied] = useState(false);
  const runs = useMemo(() => runWorkspace(state), [state]);
  const valid = runs.filter((r) => r.result);
  const comparison = useMemo(
    () =>
      valid.length > 0
        ? compareResults(valid.map((r) => ({ instanceId: r.instance.instanceId, name: r.instance.name, result: r.result! })), { taxImpact: state.assumptions.taxImpact === true })
        : null,
    [runs, state.assumptions.taxImpact],
  );
  const comparisonTable = useMemo(
    () => (comparison ? displayComparison(comparison, valid.map((r) => ({ instanceId: r.instance.instanceId, name: r.instance.name, result: r.result! })), { taxImpact: state.assumptions.taxImpact === true }) : null),
    [comparison],
  );
  const cashflowColumns = useMemo(() => (comparison?.timelines ?? []).map((t) => ({ key: t.instanceId, label: t.name, kind: "flow" as const })), [comparison]);
  const cashflowMonths = useMemo(() => (comparison?.cashflowRows ?? []).map((row) => monthRowFromIso(row.month, row.date, row.amounts)), [comparison]);
  const names = Object.fromEntries(state.instances.map((i) => [i.instanceId, i.name]));
  const full = state.instances.length >= MAX_INSTANCES;
  const chartInResults = valid.some((r) => getCalculator(r.instance.calculatorId)?.manifest.chartInResults);
  const hasSecuritiesExposure = valid.some((r) => getCalculator(r.instance.calculatorId)?.manifest.securitiesExposure);

  useEffect(() => {
    const url = `${window.location.pathname}${window.location.search}#${SHARE_PARAM}${serializeWorkspace(state)}`;
    window.history.replaceState(window.history.state, "", url);
  }, [state]);

  const share = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch (err) {
      console.debug("[workspace.share] clipboard unavailable", err);
    }
  };

  /** Result in words: the page's own headline when it has one, else each calculator's value at the horizon. */
  const shareParts = () => {
    const headline = document.querySelector<HTMLElement>(".ws-results .rv-headline")?.textContent;
    const years = state.assumptions.horizonYears;
    const answer = headline && valid.length === 1
      ? headline
      : valid.map((r) => `${r.instance.name} ${inr(r.result!.summary.finalValue)}`).join(", ") + ` after ${years} ${years === 1 ? "year" : "years"}`;
    const title = readyMade ? readyMade.title : own && valid.length === 1 ? own.manifest.name : "Comparison";
    return { title, answer, url: window.location.href };
  };
  const shareBar = valid.length > 0 ? (
    <div className="ws-sharebar" data-track data-section="share">
      <button type="button" className="ws-wa" onClick={() => window.open(whatsappShareUrl(shareParts()), "_blank", "noopener,noreferrer")}>
        Send on WhatsApp
      </button>
      <button type="button" className="ws-share" onClick={share}>{copied ? "Link copied" : "Copy link"}</button>
    </div>
  ) : null;

  const picker = (
    <section className="ws-card" aria-label="Add calculator">
      <details className="ws-picker-fold" open={!own}>
        <summary><h2>{own ? "Compare with another calculator" : "Add to workspace"} {full ? <small>(max {MAX_INSTANCES})</small> : null}</h2></summary>
      <div className="ws-picker">
        {catalogueByCategory().map(({ category, entries }) => {
          const addable = entries.filter((e) => e.comparable);
          if (addable.length === 0) return null;
          return (
            <div key={category} className="ws-picker-group">
              <h3>{category}</h3>
              <div className="ws-picker-row">
                {addable.map((e) => (
                  <button key={e.id} type="button" disabled={full} title={e.blurb} onClick={() => setState(addInstance(state, e.id))}>
                    + {e.icon} {e.name}
                  </button>
                ))}
              </div>
            </div>
          );
        })}
      </div>
      </details>
    </section>
  );
  const instances = (
    <div className="ws-instances">
      {runs.map((run, i) => (
        <InstanceCard key={run.instance.instanceId} run={run} index={i} state={state} onChange={setState} removable={!ownStandalone} />
      ))}
    </div>
  );

  const results = (
    <div className="ws-results">
      {valid.map((run) => {
        const View = getCalculatorView(run.instance.calculatorId);
        if (!View) return null;
        const peers = valid.filter((x) => x !== run).map((x) => ({ name: x.instance.name, result: x.result! }));
        return (
          <section className="ws-card" key={run.instance.instanceId} aria-label={`${run.instance.name} results`}>
            <h2>{run.instance.name}: results</h2>
            {run.result!.warnings.map((w) => (
              <p className="ws-warn" key={w}>⚠ {w}</p>
            ))}
            <View
              instanceName={run.instance.name}
              inputs={run.instance.inputs}
              globals={effectiveGlobals(state, run.instance)}
              result={run.result!}
              peers={peers}
              showTax={state.assumptions.taxImpact === true}
              chart={comparison ? <ComparisonChart timelines={comparison.timelines} /> : null}
              whatIf={(inputs) =>
                runWorkspace(updateInstance(state, run.instance.instanceId, { inputs }))
                  .filter((x) => x.instance.instanceId !== run.instance.instanceId && x.result)
                  .map((x) => ({ name: x.instance.name, result: x.result! }))
              }
            />
          </section>
        );
      })}
    </div>
  );

  /** A calculator whose result view states its answer in a headline shows that first; one without (SIP, FD) shows the comparison table, whose "Value at horizon" row is its answer, before the year-by-year table. */
  const [headlineFirst, setHeadlineFirst] = useState(true);
  const mainRef = useRef<HTMLElement>(null);
  const decided = useRef(false);
  useLayoutEffect(() => {
    if (decided.current || valid.length === 0) return;
    decided.current = true;
    setHeadlineFirst(Boolean(mainRef.current?.querySelector(".ws-results .rv-headline")));
  }, [runs]);

  const comparisonSection = (ownStandalone ? null : comparison ? (
        <section className="ws-card" aria-label="Comparison">
          <div className="ws-head">
            <h2>Comparison</h2>
          </div>
          {valid.length < 2 ? <p className="ws-sub">Add a second calculator to compare.</p> : null}
          <ComparisonTable table={comparisonTable!} ids={comparison.timelines.map((t) => t.instanceId)} names={names} />
          {chartInResults ? null : <ComparisonChart timelines={comparison.timelines} />}
          <details className="ws-cf">
            <summary>Monthly cashflows ({comparison.cashflowRows.length} dated rows)</summary>
            <YearMonthTable ariaLabel="Cashflow table" columns={cashflowColumns} months={cashflowMonths} />
          </details>
          <p className="ws-disclaimer">Planning-grade estimates, not tax advice. Returns are assumptions, not guarantees.</p>
          {hasSecuritiesExposure ? <ZerodhaReferralButton /> : null}
        </section>
      ) : (
        <p className="ws-sub">Add a calculator above to get started.</p>
      ));

  return (
    <main className="ws" ref={mainRef}>
      {own ? (
        <>
          <p className="ws-crumb">
            <button type="button" onClick={() => onNavigate?.("home")}>All calculators</button> › {own.manifest.name}
          </p>
          <h1 className="home-head">{own.manifest.name} Calculator</h1>
          <p className="home-sub">{own.manifest.blurb}</p>
        </>
      ) : readyMade ? (
        <>
          <p className="ws-crumb">
            <button type="button" onClick={() => onNavigate?.("home")}>All calculators</button> › {readyMade.page.name}
          </p>
          <h1 className="home-head">{readyMade.page.h1}</h1>
          <p className="home-sub">{readyMade.blurb}</p>
        </>
      ) : (
        <>
          <h1 className="home-head">Compare side by side</h1>
          <p className="home-sub">Add any calculators, tweak their inputs, and compare them on the same start date and horizon.</p>
        </>
      )}
      <p className="tax-year-chip">{TAX_YEAR_CONTEXT}</p>

      {/* A calculator's own page is form, then answer, then the optional shared assumptions and picker; the Workspace leads with the shared assumptions. */}
      {own ? (
        <>
          {ownStandalone ? null : <OwnPageHorizon state={state} onChange={setState} />}
          {instances}
          {headlineFirst ? results : null}
          {headlineFirst ? shareBar : null}
          {comparisonSection}
          {headlineFirst ? null : shareBar}
          {headlineFirst ? null : results}
        </>
      ) : null}
      {readyMade ? (
        <>
          {instances}
          {results}
          {shareBar}
          {comparisonSection}
        </>
      ) : null}
      {ownStandalone ? null : <AssumptionsBar state={state} onChange={setState} hideHorizon={own !== undefined} />}
      {ownStandalone ? null : picker}
      {own || readyMade ? null : (
        <>
          {instances}
          {results}
          {shareBar}
        </>
      )}

      {own || readyMade ? null : comparisonSection}
      {readyMade ? <ComparisonAbout page={readyMade.page} /> : null}
      {own ? <GuideSection view={calculatorId!} /> : null}
      {own ? <AnswerBar watch={runs} enabled={valid.length === 1} years={state.assumptions.horizonYears} barWords={valid.length === 1 ? getCalculator(valid[0].instance.calculatorId)?.manifest.barWords : undefined} /> : null}
    </main>
  );
}
