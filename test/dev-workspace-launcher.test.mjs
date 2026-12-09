import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { spawnSync } from "node:child_process";

test("development launcher and API entrypoint have valid Node syntax", async () => {
  for (const path of ["scripts/start-workspace-dev.mjs", "scripts/start-api-dev.mjs"]) {
    const result = spawnSync(process.execPath, ["--check", path], { encoding: "utf8" });
    assert.equal(result.status, 0, result.stderr || path + " failed syntax validation");
  }
});
test("API development entrypoint always reserves port 4318", async () => {
  const source = await readFile("scripts/start-api-dev.mjs", "utf8");
  assert.match(source, /process\.env\.PORT\s*=\s*"4318"/);
});
