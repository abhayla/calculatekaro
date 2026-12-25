/**
 * Ready-made comparisons: shareable Workspace states a visitor opens with one link, defaults already filled in.
 * Each is plain data over the existing registry (calculator ids + inputs); the Workspace and comparison engine know nothing about them.
 */
import { addInstance, createWorkspace, serializeWorkspace, type WorkspaceState } from "../calculators/core/workspace";
import { pathForView } from "./seo-routes";

const WORKSPACE_VIEW = "workspace";

export interface ReadyMadeComparison {
  id: string;
  title: string;
  blurb: string;
  build: (today?: Date) => WorkspaceState;
}

export const PREPAY_VS_INVEST_LINK_TEXT = "Compare prepaying this loan with investing the same money";

/** Two Home Loan cards with the same numbers and the same extra money; only the destination of that money differs. */
function prepayVsInvest(today?: Date): WorkspaceState {
  const shared = { loanAmount: 5_000_000, ratePct: 8.75, tenureYears: 20, yearlyPrepayment: 10_000, extraFrequency: "monthly", investReturnPct: 12 };
  const withCard = (state: WorkspaceState, name: string, extraGoesTo: string): WorkspaceState => {
    const added = addInstance(state, "home-loan");
    const id = added.instances.at(-1)!.instanceId;
    return { ...added, instances: added.instances.map((i) => (i.instanceId === id ? { ...i, name, inputs: { ...i.inputs, ...shared, extraGoesTo } } : i)) };
  };
  const state = withCard(withCard(createWorkspace(today), "Prepay the loan", "prepayThenInvest"), "Invest in a SIP", "invest");
  return { ...state, assumptions: { ...state.assumptions, horizonYears: 10 } };
}

export const READY_MADE_COMPARISONS: readonly ReadyMadeComparison[] = [
  {
    id: "prepay-vs-invest",
    title: "Prepay home loan or invest in a SIP?",
    blurb: "₹10,000 extra every month on a ₹50 lakh loan: see which leaves you better off after 10 years.",
    build: prepayVsInvest,
  },
];

export function readyMadeHref(comparison: ReadyMadeComparison, today?: Date): string {
  return `${pathForView(WORKSPACE_VIEW)}#w=${serializeWorkspace(comparison.build(today))}`;
}

export function prepayVsInvestHref(today?: Date): string {
  return readyMadeHref(READY_MADE_COMPARISONS[0], today);
}
