import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { goldenFor } from "./golden-snapshot";
import { listCalculators } from "./registry";

const DIR = "docs/calc-evidence/_golden";
const LEDGER = "docs/calc-evidence/golden-changes.md";
const hashOf = (text: string): string => createHash("sha256").update(text).digest("hex").slice(0, 8);

/**
 * Saved reference results. To change one on purpose: `UPDATE_GOLDEN=1 npx vitest run src/calculators/core/golden.test.ts`,
 * then add a line to docs/calc-evidence/golden-changes.md:  `- <id> <hash> <yyyy-mm-dd> <reason, at least 10 characters>`
 * (the hash is printed by the failing ledger test). Without that line the test keeps failing.
 */
describe("saved reference results of every calculator", () => {
  const ledger = existsSync(LEDGER) ? readFileSync(LEDGER, "utf8") : "";
  for (const calc of listCalculators()) {
    const id = calc.manifest.id;
    const file = `${DIR}/${id}.json`;
    const current = `${JSON.stringify(goldenFor(calc), null, 2)}\n`;
    if (process.env.UPDATE_GOLDEN === "1") {
      mkdirSync(DIR, { recursive: true });
      writeFileSync(file, current);
    }
    it(`${id}: numbers match the saved reference`, () => {
      expect(existsSync(file), `${file} is missing: run UPDATE_GOLDEN=1 and add a ledger line`).toBe(true);
      expect(current).toBe(readFileSync(file, "utf8"));
    });
    it(`${id}: the saved reference has a ledger line with a reason`, () => {
      const hash = existsSync(file) ? hashOf(readFileSync(file, "utf8")) : "none";
      const line = ledger.split("\n").find((l) => l.startsWith(`- ${id} ${hash} `));
      expect(line, `add to ${LEDGER}: "- ${id} ${hash} <yyyy-mm-dd> <reason>"`).toBeDefined();
      expect(line!.replace(`- ${id} ${hash} `, "").trim().length).toBeGreaterThan(15);
    });
  }
});
