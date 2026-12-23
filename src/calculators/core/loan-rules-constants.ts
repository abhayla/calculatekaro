/** Bank and RBI rules that shape loan calculators, one flat entry per rule.
 * `checkedOn` is the day the source was last read; the daily rules check (scripts/rules-check.mjs) opens an issue when it is older than 90 days. */
export interface LoanRule {
  id: string;
  name: string;
  /** The rule in the words the page uses. */
  summary: string;
  source: string;
  quote: string;
  /** ISO date the source was last read. */
  checkedOn: string;
}

export const LOAN_RULES: LoanRule[] = [
  {
    id: "rbi-prepayment",
    name: "No pre-payment charge on floating-rate loans to individuals",
    summary: "A floating-rate home loan to an individual carries no closing charge (RBI pre-payment rules of 2 July 2025, for loans sanctioned or renewed from 1 January 2026).",
    source: "https://www.rbi.org.in/scripts/FS_Notification.aspx?Id=12878",
    quote: "Summary of paras 5(i) and 5(iii), not a word-for-word copy: an RE shall not levy pre-payment charges on floating rate loans granted for purposes other than business to individuals (Pre-payment Charges on Loans Directions, 2025, circular RBI/2025-26/64 of 2 July 2025; applies to loans sanctioned or renewed on or after January 1, 2026)",
    checkedOn: "2026-12-23",
  },
];

export function loanRule(id: string): LoanRule {
  const rule = LOAN_RULES.find((entry) => entry.id === id);
  if (!rule) throw new Error(`[loan-rules] unknown rule id "${id}"`);
  return rule;
}
