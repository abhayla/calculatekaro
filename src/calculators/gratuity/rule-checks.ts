/** Staleness marker read by scripts/rules-check.mjs: the daily check opens an issue when `checkedOn` is over 90 days old.
 * Covers the gratuity cap, service years and 26/30 divisor (gratuity/rules.ts).
 * Reread the official sources quoted there, then update the values and this date in the same PR. */
export const RULE_CHECKS = [{ id: "gratuity-labour-code-rules", checkedOn: "2026-12-23" }] as const;
