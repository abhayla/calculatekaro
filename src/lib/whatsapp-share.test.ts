import { describe, expect, it } from "vitest";
import { buildShareMessage, whatsappShareUrl } from "./whatsapp-share";

const parts = { title: "SIP calculator", answer: "₹10,000 a month grows to  ₹1.16 Cr after 15 years", url: "https://calculatekaro.in/sip-calculator/#w=abc&x=1" };

describe("whatsapp share", () => {
  it("states scenario, result, disclaimer and the link, on separate lines", () => {
    const lines = buildShareMessage(parts).split("\n");
    expect(lines[0]).toBe("SIP calculator: ₹10,000 a month grows to ₹1.16 Cr after 15 years");
    expect(lines[1]).toMatch(/not advice/);
    expect(lines[3]).toBe(parts.url);
  });
  it("round-trips through the wa.me text parameter without losing the link or rupee sign", () => {
    const url = new URL(whatsappShareUrl(parts));
    expect(url.origin + url.pathname).toBe("https://wa.me/");
    const text = url.searchParams.get("text")!;
    expect(text).toContain("₹1.16 Cr");
    expect(text.endsWith(parts.url)).toBe(true);
  });
});
