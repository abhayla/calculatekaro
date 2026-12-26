import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { SEO_ROUTES, ogImageUrlFor } from "./seo-routes";
import { allShareCards, shareCardFor } from "./share-card";

const PNG_SIGNATURE = "89504e470d0a1a0a";
const route = (slug: string) => SEO_ROUTES.find((r) => r.slug === slug)!;

describe("share cards (the data behind each page's share image)", () => {
  it("SIP leads with its default answer, the question and a note", () => {
    const card = shareCardFor(route("sip-calculator"));
    expect(card).toMatchObject({ stem: "sip-calculator", answer: "₹56 lakh", question: "₹25,000 a month for 10 years at 12%" });
    expect(card.subtitle).toBeUndefined();
  });
  it("a page with no share answer falls back to its title and a one-line subtitle", () => {
    const card = shareCardFor(route("home-loan-balance-transfer-calculator"));
    expect(card.answer).toBeUndefined();
    expect(card.subtitle?.length).toBeGreaterThan(20);
    expect(card.subtitle!.length).toBeLessThanOrEqual(125);
  });
  it("the home page and Compare page get a card too", () => {
    expect(shareCardFor(route("")).stem).toBe("home");
    expect(shareCardFor(route("compare-investments")).stem).toBe("compare-investments");
  });
  it("every page has a distinct card stem", () => {
    const stems = allShareCards().map((c) => c.stem);
    expect(new Set(stems).size).toBe(stems.length);
  });
  it("any answer is plausible: a rupee figure, not blank, NaN or Infinity", () => {
    for (const card of allShareCards().filter((c) => c.answer)) {
      expect(card.answer, card.stem).toMatch(/^₹[\d.,]+( lakh| crore)?$/);
    }
  });
});

describe("committed share images", () => {
  const committed: Record<string, unknown> = JSON.parse(readFileSync("src/lib/share-cards.json", "utf8"));
  it("share-cards.json matches what the pages produce now (run `npm run og` after changing a page or answer)", () => {
    expect(committed).toEqual(Object.fromEntries(allShareCards().map((c) => [c.stem, c])));
  });
  it.each(SEO_ROUTES.map((r) => [r.slug || "home", r] as const))("%s has a 1200x630 PNG and the URL rule is /og/<slug>.png", (stem, r) => {
    const png = readFileSync(`public/og/${stem}.png`);
    expect(png.subarray(0, 8).toString("hex")).toBe(PNG_SIGNATURE);
    expect([png.readUInt32BE(16), png.readUInt32BE(20)]).toEqual([1200, 630]);
    expect(ogImageUrlFor(r)).toBe(`https://calculatekaro.in/og/${stem}.png`);
  });
  it("the build-time prerender uses the same URL rule as the app", () => {
    expect(readFileSync("scripts/prerender.mjs", "utf8")).toContain('`${BASE}/og/${r.slug || "home"}.png`');
  });
});
