import { getCalculator } from "./registry";
import { monthlyNetSeries } from "./cashflow-math";
import { standardResultViolations } from "./contract-check";
import { defaultsFor } from "./schema-validation";
import {
  InputValidationError,
  MONTHLY_NET_EXPORT,
  type ExportKey,
  type GlobalAssumptions,
  type InputError,
  type InputValues,
  type SeriesField,
  type OverridableAssumptions,
  type StandardResult,
} from "./types";

/** Comparison supports 2..5 calculators; the Workspace holds at most this many. */
export const MAX_INSTANCES = 5;
export const MIN_HORIZON_YEARS = 1;
export const MAX_HORIZON_YEARS = 40;

export interface WorkspaceAssumptions {
  startDate: string;
  horizonYears: number;
  inflationPct: number;
  taxSlabPct: number;
  /** "Show tax impact": adds after-tax rows to the comparison and views. Off by default; core results stay pre-tax. */
  taxImpact?: boolean;
}

export interface InputLink {
  fromInstanceId: string;
  exportKey: ExportKey;
}

export interface WorkspaceInstance {
  instanceId: string;
  calculatorId: string;
  name: string;
  inputs: InputValues;
  /** Series inputs fed from another instance's monthly net cashflow: inputKey → source instance. Set by link/auto-link, removed by unlink. */
  links?: Record<string, InputLink>;
  /** Per-instance override of a shared assumption. Start date and horizon are NOT overridable: alignment is the point. */
  overrides: Partial<OverridableAssumptions>;
}

export interface WorkspaceState {
  version: 1;
  assumptions: WorkspaceAssumptions;
  instances: WorkspaceInstance[];
}

export function defaultAssumptions(today: Date = new Date()): WorkspaceAssumptions {
  return {
    startDate: today.toISOString().slice(0, 10),
    horizonYears: 10,
    inflationPct: 6,
    taxSlabPct: 30,
  };
}

export function createWorkspace(today?: Date): WorkspaceState {
  return { version: 1, assumptions: defaultAssumptions(today), instances: [] };
}

export function toGlobals(a: WorkspaceAssumptions): GlobalAssumptions {
  return {
    startDate: a.startDate,
    horizonMonths: Math.round(a.horizonYears * 12),
    inflationPct: a.inflationPct,
    taxSlabPct: a.taxSlabPct,
  };
}

/** Workspace assumptions with this instance's overrides applied. */
export function effectiveGlobals(state: WorkspaceState, instance: WorkspaceInstance): GlobalAssumptions {
  return { ...toGlobals(state.assumptions), ...instance.overrides };
}

function nextInstanceId(state: WorkspaceState): string {
  const used = new Set(state.instances.map((i) => i.instanceId));
  let n = state.instances.length + 1;
  while (used.has(`w${n}`)) n++;
  return `w${n}`;
}

function nextName(state: WorkspaceState, base: string): string {
  const taken = new Set(state.instances.map((i) => i.name));
  if (!taken.has(base)) return base;
  let n = 2;
  while (taken.has(`${base} #${n}`)) n++;
  return `${base} #${n}`;
}

/** Adds a calculator (with its default inputs). The same calculator may be added repeatedly. */
export function addInstance(state: WorkspaceState, calculatorId: string): WorkspaceState {
  const calc = getCalculator(calculatorId);
  if (!calc) throw new Error(`[workspace.addInstance] unknown calculator "${calculatorId}"`);
  if (state.instances.length >= MAX_INSTANCES) {
    throw new Error(`[workspace.addInstance] a Workspace holds at most ${MAX_INSTANCES} calculators`);
  }
  const instance: WorkspaceInstance = {
    instanceId: nextInstanceId(state),
    calculatorId,
    name: nextName(state, calc.manifest.name),
    inputs: defaultsFor(calc.schema),
    overrides: {},
  };
  const next = { ...state, instances: [...state.instances, instance] };
  return autoLinkNewInstance(next, instance);
}

/** The Workspace a calculator's own page opens with: that one calculator, on the horizon its manifest asks for (else the usual default). */
export function createOwnPageWorkspace(calculatorId: string, today?: Date): WorkspaceState {
  const base = createWorkspace(today);
  const years = getCalculator(calculatorId)?.manifest.defaultHorizonYears;
  const fits = years !== undefined && Number.isInteger(years) && years >= MIN_HORIZON_YEARS && years <= MAX_HORIZON_YEARS;
  const sized = fits ? { ...base, assumptions: { ...base.assumptions, horizonYears: years } } : base;
  return addInstance(sized, calculatorId);
}

function seriesFields(calculatorId: string): SeriesField[] {
  const calc = getCalculator(calculatorId);
  return (calc?.schema ?? []).filter((f): f is SeriesField => f.type === "series");
}

/** A base is an instance that is not itself funded from a series, so it can be a funding source. A standalone tool is never one. */
function isBase(instance: WorkspaceInstance): boolean {
  return seriesFields(instance.calculatorId).length === 0 && getCalculator(instance.calculatorId)?.manifest.standalone !== true;
}

/**
 * Can this card fund another one? Only a card that keeps paying money out after day one (EMIs, SIP
 * instalments, rent) has a monthly outflow for another card to be funded from. A card that pays income
 * to the user (a withdrawal plan) or only has an opening and closing lump is compared on its own inputs.
 * The first month (opening lump) and last month (closing settlement) are left out so a big sale cannot hide the monthly outflows.
 * Decided from the card's current inputs; a link saved in a share URL is kept as saved.
 */
export function isMonthlyOutflow(net: number[]): boolean {
  return net.slice(1, -1).reduce((sum, n) => sum + n, 0) < 0;
}

export function paysOutEveryMonth(state: WorkspaceState, instance: WorkspaceInstance): boolean {
  if (!isBase(instance)) return false;
  const result = runWorkspace({ ...state, instances: [instance] })[0]?.result;
  if (!result) return false;
  return isMonthlyOutflow(monthlyNetSeries(result));
}

/** The first card a funding input may be linked to, or undefined. Shared by auto-link and the "Fund from" control. */
export function fundingSourceFor(state: WorkspaceState, target: WorkspaceInstance): WorkspaceInstance | undefined {
  return state.instances.find((i) => i.instanceId !== target.instanceId && paysOutEveryMonth(state, i));
}

/**
 * When a calculator with a funding input is added and the workspace already has a card that pays out every
 * month, link the input to the first such card (shown on the card, undone with "Use its own inputs").
 * Otherwise nothing is linked and each card is compared on its own inputs.
 */
function autoLinkNewInstance(state: WorkspaceState, added: WorkspaceInstance): WorkspaceState {
  const base = fundingSourceFor(state, added);
  const field = seriesFields(added.calculatorId).find((f) => f.accepts.includes(MONTHLY_NET_EXPORT));
  if (!base || !field) return state;
  return linkInput(state, added.instanceId, field.key, base.instanceId);
}

/** Does following links from `fromId` reach `targetId`? Used to refuse cycles. */
function reaches(state: WorkspaceState, fromId: string, targetId: string): boolean {
  if (fromId === targetId) return true;
  const from = state.instances.find((i) => i.instanceId === fromId);
  return Object.values(from?.links ?? {}).some((l) => reaches(state, l.fromInstanceId, targetId));
}

/** Links a series input to another instance's monthly net cashflow. Throws on an invalid or cyclic link. */
export function linkInput(state: WorkspaceState, instanceId: string, inputKey: string, fromInstanceId: string): WorkspaceState {
  const target = state.instances.find((i) => i.instanceId === instanceId);
  const source = state.instances.find((i) => i.instanceId === fromInstanceId);
  if (!target || !source) throw new Error(`[workspace.linkInput] unknown instance "${instanceId}" or "${fromInstanceId}"`);
  const field = seriesFields(target.calculatorId).find((f) => f.key === inputKey);
  if (!field) throw new Error(`[workspace.linkInput] "${inputKey}" is not a linkable input of ${target.calculatorId}`);
  if (reaches(state, fromInstanceId, instanceId)) {
    throw new Error(`[workspace.linkInput] linking "${source.name}" into "${target.name}" would create a cycle`);
  }
  const link: InputLink = { fromInstanceId, exportKey: MONTHLY_NET_EXPORT };
  return updateInstance(state, instanceId, { links: { ...(target.links ?? {}), [inputKey]: link } });
}

export function unlinkInput(state: WorkspaceState, instanceId: string, inputKey: string): WorkspaceState {
  const target = state.instances.find((i) => i.instanceId === instanceId);
  if (!target?.links || !(inputKey in target.links)) return state;
  const { [inputKey]: _removed, ...rest } = target.links;
  return updateInstance(state, instanceId, { links: rest });
}

export function removeInstance(state: WorkspaceState, instanceId: string): WorkspaceState {
  return {
    ...state,
    instances: state.instances
      .filter((i) => i.instanceId !== instanceId)
      .map((i) => {
        if (!i.links) return i;
        const links = Object.fromEntries(Object.entries(i.links).filter(([, l]) => l.fromInstanceId !== instanceId));
        return { ...i, links };
      }),
  };
}

export function updateInstance(
  state: WorkspaceState,
  instanceId: string,
  patch: Partial<Pick<WorkspaceInstance, "name" | "inputs" | "overrides" | "links">>,
): WorkspaceState {
  return {
    ...state,
    instances: state.instances.map((i) => (i.instanceId === instanceId ? { ...i, ...patch } : i)),
  };
}

export interface InstanceRun {
  instance: WorkspaceInstance;
  result?: StandardResult;
  errors: InputError[];
}

/**
 * Runs every instance on the shared start date + horizon, sources before the instances linked to them.
 * A failing instance never blocks the others; one linked to a failing or missing source reports why.
 */
export function runWorkspace(state: WorkspaceState): InstanceRun[] {
  const runs = new Map<string, InstanceRun>();
  const inProgress = new Set<string>();

  const runOne = (instance: WorkspaceInstance): InstanceRun => {
    const done = runs.get(instance.instanceId);
    if (done) return done;
    const calc = getCalculator(instance.calculatorId);
    if (!calc) {
      return { instance, errors: [{ key: "calculator", message: `unknown calculator "${instance.calculatorId}"` }] };
    }
    inProgress.add(instance.instanceId);
    const inputs: InputValues = { ...instance.inputs };
    const linkErrors: InputError[] = [];
    for (const [inputKey, link] of Object.entries(instance.links ?? {})) {
      const source = state.instances.find((i) => i.instanceId === link.fromInstanceId);
      const sourceRun = source && !inProgress.has(source.instanceId) ? runOne(source) : undefined;
      if (!sourceRun?.result) {
        linkErrors.push({ key: inputKey, message: source ? `linked card "${source.name}" has no valid result` : "linked card no longer exists" });
      } else {
        inputs[inputKey] = monthlyNetSeries(sourceRun.result);
      }
    }
    inProgress.delete(instance.instanceId);
    const outcome = linkErrors.length > 0 ? ({ instance, errors: linkErrors } as InstanceRun) : computeInstance(state, instance, inputs);
    runs.set(instance.instanceId, outcome);
    return outcome;
  };

  return state.instances.map(runOne);
}

function computeInstance(state: WorkspaceState, instance: WorkspaceInstance, inputs: InputValues): InstanceRun {
  const calc = getCalculator(instance.calculatorId)!;
  try {
    const result = calc.compute(inputs, effectiveGlobals(state, instance));
    const violations = standardResultViolations(result);
    if (violations.length > 0) {
      return { instance, errors: violations.map((message) => ({ key: "result", message })) };
    }
    return { instance, result, errors: [] };
  } catch (err) {
    if (err instanceof InputValidationError) return { instance, errors: err.errors };
    throw err;
  }
}

// ---- URL / JSON serialization -------------------------------------------------

function toBase64Url(json: string): string {
  const bytes = new TextEncoder().encode(json);
  let bin = "";
  bytes.forEach((b) => (bin += String.fromCharCode(b)));
  return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function fromBase64Url(text: string): string {
  const padded = text.replace(/-/g, "+").replace(/_/g, "/").padEnd(Math.ceil(text.length / 4) * 4, "=");
  const bin = atob(padded);
  return new TextDecoder().decode(Uint8Array.from(bin, (c) => c.charCodeAt(0)));
}

export function serializeWorkspace(state: WorkspaceState): string {
  return toBase64Url(JSON.stringify(state));
}

function isRecord(x: unknown): x is Record<string, unknown> {
  return typeof x === "object" && x !== null && !Array.isArray(x);
}

function isLinkMap(x: unknown): boolean {
  return (
    isRecord(x) &&
    Object.values(x).every((l) => isRecord(l) && typeof l.fromInstanceId === "string" && l.exportKey === MONTHLY_NET_EXPORT)
  );
}

/** A saved link can carry inputs a calculator has since retired; they are dropped so the link still opens (missing ones take their defaults). Unknown calculators are left for runWorkspace to report. */
function currentInputs(calculatorId: string, inputs: InputValues): InputValues {
  const calc = getCalculator(calculatorId);
  if (!calc) return inputs;
  const known = new Set(calc.schema.map((f) => f.key));
  return Object.fromEntries(Object.entries(inputs).filter(([key]) => known.has(key)));
}

/** Parses a shared workspace string. Returns null on anything malformed (never throws). */
export function parseWorkspace(text: string): WorkspaceState | null {
  try {
    const data: unknown = JSON.parse(fromBase64Url(text));
    if (!isRecord(data) || data.version !== 1 || !isRecord(data.assumptions) || !Array.isArray(data.instances)) {
      return null;
    }
    const a = data.assumptions;
    if (
      typeof a.startDate !== "string" ||
      typeof a.horizonYears !== "number" ||
      typeof a.inflationPct !== "number" ||
      typeof a.taxSlabPct !== "number" ||
      !(a.horizonYears >= MIN_HORIZON_YEARS && a.horizonYears <= MAX_HORIZON_YEARS)
    ) {
      return null;
    }
    const instances: WorkspaceInstance[] = [];
    for (const raw of data.instances.slice(0, MAX_INSTANCES)) {
      if (
        !isRecord(raw) ||
        typeof raw.instanceId !== "string" ||
        typeof raw.calculatorId !== "string" ||
        typeof raw.name !== "string" ||
        !isRecord(raw.inputs) ||
        !isRecord(raw.overrides) ||
        !(raw.links === undefined || isLinkMap(raw.links))
      ) {
        return null;
      }
      instances.push({
        instanceId: raw.instanceId,
        calculatorId: raw.calculatorId,
        name: raw.name,
        inputs: currentInputs(raw.calculatorId, raw.inputs as InputValues),
        overrides: raw.overrides as Partial<OverridableAssumptions>,
        ...(raw.links === undefined ? {} : { links: raw.links as Record<string, InputLink> }),
      });
    }
    return {
      version: 1,
      assumptions: {
        startDate: a.startDate,
        horizonYears: a.horizonYears,
        inflationPct: a.inflationPct,
        taxSlabPct: a.taxSlabPct,
        ...(a.taxImpact === true ? { taxImpact: true } : {}),
      },
      instances,
    };
  } catch {
    return null;
  }
}
