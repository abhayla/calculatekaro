// Step 4 of the calculator loop: run the new test file before any calculator code exists and save the failing run.
//   npm run loop:red -- <id>      writes docs/calc-evidence/<id>/red-run.txt
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { testNames } from "./loop-gate-checks.mjs";

const id = process.argv[2];
if (!id || !/^[a-z0-9-]+$/.test(id)) {
  console.error("usage: npm run loop:red -- <calculator-id>");
  process.exit(2);
}
const folder = `src/calculators/${id}`;
const testFile = `${folder}/${id}.test.ts`;
if (!existsSync(testFile)) {
  console.error(`${testFile} does not exist: write the tests first`);
  process.exit(2);
}
if (existsSync(`${folder}/index.ts`)) {
  console.error(`${folder}/index.ts already exists: a red run is only valid before any calculator code`);
  process.exit(2);
}
const run = spawnSync("npx", ["vitest", "run", testFile], { encoding: "utf8" });
const code = run.status ?? 1;
if (code === 0) {
  console.error("The tests PASSED with no calculator code, so they test nothing. Fix the tests.");
  process.exit(1);
}
const names = testNames(readFileSync(testFile, "utf8"));
const outDir = `docs/calc-evidence/${id}`;
mkdirSync(outDir, { recursive: true });
const tail = `${run.stdout}${run.stderr}`.split("\n").slice(-25).join("\n");
writeFileSync(`${outDir}/red-run.txt`, `RED-EXIT: ${code}\nTESTS: ${names.length}\n${names.map((n) => `- ${n}`).join("\n")}\n\n--- last lines of the run ---\n${tail}\n`);
console.log(`Saved ${outDir}/red-run.txt (exit ${code}, ${names.length} tests listed)`);
