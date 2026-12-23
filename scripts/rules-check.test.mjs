import { describe, expect, it } from "vitest";
import { plannedIssues, ruleChecks } from "./rules-check.mjs";

const CONSTANTS = `export const RULE_CHECKS = [{ id: "ppf-rate", source: "https://x", quote: "7.1%", checkedOn: "2026-09-30" }];`;
describe("rules check", () => {
  it("reads rule ids and dates", () => expect(ruleChecks(CONSTANTS)).toEqual([{ id: "ppf-rate", checkedOn: "2026-09-30" }]));
  it("raises a stale rule after 90 days, not before", () => {
    expect(plannedIssues("2026-12-20", { f: CONSTANTS }, [])).toEqual([]);
    expect(plannedIssues("2027-01-05", { f: CONSTANTS }, []).map((i) => i.title).join()).toMatch(/ppf-rate/);
  });
  it("raises the fixed quarterly and post-Budget reviews on their day", () => {
    expect(plannedIssues("2027-01-01", {}, []).map((i) => i.title)).toEqual(["Recheck small-savings rates (Jan-Mar quarter) 2027"]);
    expect(plannedIssues("2027-02-02", {}, [])[0].title).toMatch(/Post-Budget/);
    expect(plannedIssues("2027-03-15", {}, [])).toEqual([]);
  });
  it("asks for Search Console numbers 14 days after going live", () => {
    const row = { id: "swp", name: "SWP", liveOn: "2027-01-10" };
    expect(plannedIssues("2027-01-23", {}, [row])).toEqual([]);
    expect(plannedIssues("2027-01-24", {}, [row])[0].title).toBe("Measure SWP: Search Console numbers");
  });
});
