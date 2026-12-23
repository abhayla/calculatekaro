import { describe, expect, it } from "vitest";
import { listCalculators } from "../calculators/core/registry";
import { catalogueByCategory, filterGroupsByQuery, listCatalogue } from "./catalogue";
import { NOT_FOUND_VIEW, SEO_ROUTES, pathForView, viewForPath } from "./seo-routes";

describe("catalogue: the one calculator list", () => {
  it("lists every registered calculator once; a standalone tool (Salary) is listed but not comparable", () => {
    const entries = listCatalogue();
    for (const { manifest } of listCalculators()) {
      expect(entries.find((e) => e.id === manifest.id)).toMatchObject({ name: manifest.name, comparable: manifest.standalone !== true });
    }
    expect(entries.find((e) => e.id === "salary")?.comparable).toBe(false);
    expect(entries.filter((e) => !e.comparable).map((e) => e.id)).toEqual(["salary"]);
    expect(entries).toHaveLength(listCalculators().length);
    expect(new Set(entries.map((e) => e.id)).size).toBe(entries.length);
  });

  it("groups every entry exactly once, with no empty category", () => {
    const groups = catalogueByCategory();
    expect(groups.flatMap((g) => g.entries)).toHaveLength(listCatalogue().length);
    expect(groups.every((g) => g.entries.length > 0)).toBe(true);
  });

  it("gives every entry its own page: a unique URL that maps back to it", () => {
    const paths = listCatalogue().map((e) => {
      const path = pathForView(e.id);
      expect(path, `${e.id} has no route (add src/calculators/${e.id}/seo.json)`).not.toBe("/");
      expect(viewForPath(path)).toBe(e.id);
      return path;
    });
    expect(new Set(paths).size).toBe(paths.length);
  });

  it("route slugs and views are unique, and an unknown URL is not-found rather than home", () => {
    expect(new Set(SEO_ROUTES.map((r) => r.slug)).size).toBe(SEO_ROUTES.length);
    expect(new Set(SEO_ROUTES.map((r) => r.view)).size).toBe(SEO_ROUTES.length);
    expect(viewForPath("/no-such-page/")).toBe(NOT_FOUND_VIEW);
    expect(viewForPath("/")).toBe("home");
  });
});

describe("filterGroupsByQuery: finding a calculator on a long list", () => {
  const names = (query: string): string[] => filterGroupsByQuery(catalogueByCategory(), query).flatMap((g) => g.entries.map((e) => e.name));

  it("returns every group untouched for an empty or blank search", () => {
    expect(filterGroupsByQuery(catalogueByCategory(), "")).toEqual(catalogueByCategory());
    expect(filterGroupsByQuery(catalogueByCategory(), "   ")).toEqual(catalogueByCategory());
  });
  it("matches the name, ignoring case", () => {
    expect(names("sip")).toContain("Mutual Fund SIP");
    expect(names("PPF")).toContain("PPF");
  });
  it("matches words in the one-line description, so a plain-words search works", () => {
    expect(names("pension")).toContain("NPS");
    expect(names("prepaying")).toContain("Home Loan");
  });
  it("needs every word of the search to match, and drops categories with no match", () => {
    expect(names("home loan")).toEqual(expect.arrayContaining(["Home Loan"]));
    expect(filterGroupsByQuery(catalogueByCategory(), "salary").every((g) => g.entries.length > 0)).toBe(true);
    expect(names("zzzz")).toEqual([]);
  });
});

