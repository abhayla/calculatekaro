// One definition of "the code a calculator's scenario run depends on", shared by the gate and the scenario runner:
// the calculator's own folder plus the shared code every calculator uses. Hashes COMMITTED trees (git rev-parse HEAD:path).
import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";

export function codeTreeHash(id) {
  const paths = [`src/calculators/${id}`, "src/calculators/core", "src/lib", "src/components"];
  const trees = paths.map((p) => {
    try {
      return execFileSync("git", ["rev-parse", `HEAD:${p}`], { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }).trim();
    } catch {
      return "none";
    }
  });
  return createHash("sha256").update(trees.join(" ")).digest("hex").slice(0, 16);
}
