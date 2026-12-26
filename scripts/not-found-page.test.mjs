import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const nginx = readFileSync("nginx.conf", "utf8").replace(/#.*$/gm, "");

describe("nginx answers an unknown address with a real 404", () => {
  it("does not fall back to the home page for an address with no file", () => {
    expect(nginx).toMatch(/try_files\s+\$uri\s+\$uri\/\s+=404;/);
    expect(nginx).not.toMatch(/try_files[^;]*\/index\.html/);
  });

  it("sends the 404 page for that status, and only internally", () => {
    expect(nginx).toMatch(/error_page\s+404\s+\/404\.html;/);
    expect(nginx).toMatch(/location\s+=\s+\/404\.html\s*\{\s*internal;\s*\}/);
  });
});
