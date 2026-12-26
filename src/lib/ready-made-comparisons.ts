/**
 * Ready-made comparisons: a shareable Workspace state plus its own indexable page, declared as data.
 * Each `src/comparisons/<id>.json` lists calculator ids, names and inputs and carries the page text;
 * dropping a file in adds the Workspace state, the address, the static page text and the sitemap entry.
 * The Workspace and comparison engine know nothing about any particular pair.
 */
import { addInstance, createWorkspace, type WorkspaceState } from "../calculators/core/workspace";
import type { InputValue } from "../calculators/core/types";
import type { SeoRoute } from "./seo-routes";

const COMPARISON_VIEW_PREFIX = "comparison-";

export interface ComparisonInstanceData {
  calculatorId: string;
  name: string;
  inputs: Record<string, InputValue>;
}

/** The page record fields are the same ones a calculator's `seo.json` carries, so one prerender path serves both. */
export type ComparisonData = Omit<SeoRoute, "view"> & {
  blurb: string;
  horizonYears: number;
  instances: ComparisonInstanceData[];
};

export interface ReadyMadeComparison {
  id: string;
  /** View id and address come from the route record, never typed twice. */
  view: string;
  slug: string;
  title: string;
  blurb: string;
  page: ComparisonData;
  build: (today?: Date) => WorkspaceState;
}

export const PREPAY_VS_INVEST_LINK_TEXT = "Compare prepaying this loan with investing the same money";
export const PREPAY_VS_INVEST_ID = "prepay-vs-invest";

export function comparisonViewFor(id: string): string {
  return `${COMPARISON_VIEW_PREFIX}${id}`;
}

const comparisonFiles = import.meta.glob<ComparisonData>("../comparisons/*.json", { eager: true, import: "default" });

export function stateFromData(data: ComparisonData, today?: Date): WorkspaceState {
  const withCards = data.instances.reduce((state, card) => {
    const added = addInstance(state, card.calculatorId);
    const id = added.instances.at(-1)!.instanceId;
    return { ...added, instances: added.instances.map((i) => (i.instanceId === id ? { ...i, name: card.name, inputs: { ...i.inputs, ...card.inputs } } : i)) };
  }, createWorkspace(today));
  return { ...withCards, assumptions: { ...withCards.assumptions, horizonYears: data.horizonYears } };
}

export const READY_MADE_COMPARISONS: readonly ReadyMadeComparison[] = Object.entries(comparisonFiles)
  .flatMap(([path, page]) => {
    const id = /\/comparisons\/([^/]+)\.json$/.exec(path)?.[1];
    return id ? [{ id, view: comparisonViewFor(id), slug: page.slug, title: page.h1, blurb: page.blurb, page, build: (today?: Date) => stateFromData(page, today) }] : [];
  })
  .sort((a, b) => a.id.localeCompare(b.id));

/** The page record of every ready-made comparison, in the shape the route table takes. */
export const COMPARISON_ROUTES: SeoRoute[] = READY_MADE_COMPARISONS.map((c) => ({ ...c.page, view: c.view }));

export function comparisonForView(view: string): ReadyMadeComparison | undefined {
  return READY_MADE_COMPARISONS.find((c) => c.view === view);
}

/** Plain address of the comparison's own page: indexable, no #fragment. */
export function readyMadeHref(comparison: ReadyMadeComparison): string {
  return `/${comparison.slug}/`;
}

export function prepayVsInvestHref(): string {
  return readyMadeHref(READY_MADE_COMPARISONS.find((c) => c.id === PREPAY_VS_INVEST_ID)!);
}
