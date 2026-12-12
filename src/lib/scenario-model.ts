/**
 * Selection model layered over the car-finance engine. A "scenario" is one
 * (actor × mode) pair, keyed `"<actorId>:<mode>"`. The UI lets the user tick any
 * subset; this module turns the input set + checked keys into the ordered,
 * colour-assigned, computed rows the report renders. Math lives in car-finance.ts.
 */

import {
  ACTORS,
  computeScenario,
  type ActorConfig,
  type Inputs,
  type Mode,
  type ScenarioResult,
} from "./car-finance";

/** Stable palette cycled across every (actor, mode) cell, matching the mockup. */
export const PALETTE = [
  "#fda4b0",
  "#f6c267",
  "#8fd4f5",
  "#54c79f",
  "#9c7bf0",
  "#5fc9bd",
  "#ef9bc8",
  "#7b78e8",
  "#f0a868",
  "#67c2a0",
  "#c08fe0",
  "#6fb8e8",
] as const;

/** Scenarios checked on first load (mockup default). */
export const DEFAULT_ON: readonly string[] = [
  "sal:cash",
  "co:loan",
  "co:lease",
  "ctc:ctc",
  "se:loan",
  "hire:loan",
];

/** Every (actor, mode) pair the engine supports, in ACTORS × modes order. */
export const ALL_SCENARIO_KEYS: readonly string[] = ACTORS.flatMap((a) => a.modes.map((m) => `${a.id}:${m.key}`));

/** Scenario key for an (actor, mode) pair. */
export function scenarioKey(actorId: string, mode: Mode): string {
  return `${actorId}:${mode}`;
}

/** The fixed colour for a scenario key, assigned by its position in ACTORS × modes. */
export function colorFor(key: string): string {
  let i = 0;
  for (const a of ACTORS) {
    for (const m of a.modes) {
      if (scenarioKey(a.id, m.key) === key) return PALETTE[i % PALETTE.length];
      i++;
    }
  }
  return PALETTE[0];
}

/** A selected scenario with its colour, labels and computed result. */
export interface SelectedScenario {
  key: string;
  actor: ActorConfig;
  mode: Mode;
  /** Mode label, e.g. "Loan". */
  modeLabel: string;
  /** Compact label: "Salaried · Loan" (actor name trimmed at the em dash). */
  label: string;
  /** Full label: "Salaried — personal · Loan". */
  full: string;
  color: string;
  result: ScenarioResult;
}

/**
 * Computes every checked scenario over the holding horizon, in ACTORS × modes
 * order. Colour is positional (stable as the selection changes).
 */
export function selectedScenarios(
  inputs: Inputs,
  selected: ReadonlySet<string>,
): SelectedScenario[] {
  const out: SelectedScenario[] = [];
  let i = 0;
  for (const actor of ACTORS) {
    for (const m of actor.modes) {
      const key = scenarioKey(actor.id, m.key);
      const color = PALETTE[i % PALETTE.length];
      i++;
      if (!selected.has(key)) continue;
      const shortName = actor.name.split("—")[0].trim();
      out.push({
        key,
        actor,
        mode: m.key,
        modeLabel: m.label,
        label: `${shortName} · ${m.label}`,
        full: `${actor.name} · ${m.label}`,
        color,
        result: computeScenario(actor, m.key, inputs, inputs.years),
      });
    }
  }
  return out;
}
