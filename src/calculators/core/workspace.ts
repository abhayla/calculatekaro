import { getCalculator } from "./registry";
import { standardResultViolations } from "./contract-check";
import { defaultsFor } from "./schema-validation";
import {
  InputValidationError,
  type GlobalAssumptions,
  type InputError,
  type InputValues,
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

export interface WorkspaceInstance {
  instanceId: string;
  calculatorId: string;
  name: string;
  inputs: InputValues;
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
  return { ...state, instances: [...state.instances, instance] };
}

export function removeInstance(state: WorkspaceState, instanceId: string): WorkspaceState {
  return { ...state, instances: state.instances.filter((i) => i.instanceId !== instanceId) };
}

export function updateInstance(
  state: WorkspaceState,
  instanceId: string,
  patch: Partial<Pick<WorkspaceInstance, "name" | "inputs" | "overrides">>,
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

/** Runs every instance on the shared start date + horizon. A failing instance never blocks the others. */
export function runWorkspace(state: WorkspaceState): InstanceRun[] {
  return state.instances.map((instance): InstanceRun => {
    const calc = getCalculator(instance.calculatorId);
    if (!calc) {
      return { instance, errors: [{ key: "calculator", message: `unknown calculator "${instance.calculatorId}"` }] };
    }
    try {
      const result = calc.compute(instance.inputs, effectiveGlobals(state, instance));
      const violations = standardResultViolations(result);
      if (violations.length > 0) {
        return { instance, errors: violations.map((message) => ({ key: "result", message })) };
      }
      return { instance, result, errors: [] };
    } catch (err) {
      if (err instanceof InputValidationError) return { instance, errors: err.errors };
      throw err;
    }
  });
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
        !isRecord(raw.overrides)
      ) {
        return null;
      }
      instances.push({
        instanceId: raw.instanceId,
        calculatorId: raw.calculatorId,
        name: raw.name,
        inputs: raw.inputs as InputValues,
        overrides: raw.overrides as Partial<OverridableAssumptions>,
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
