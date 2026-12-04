import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { Script } from "node:vm";

test("founder workspace inline JavaScript parses successfully", async () => {
  const html = await readFile(new URL("../public/index.html", import.meta.url), "utf8");
  const scripts = [...html.matchAll(/<script>([\\s\\S]*?)<\\/script>/g)];
  assert.equal(scripts.length, 1, "expected one inline workspace script");
  assert.doesNotThrow(() => new Script(scripts[0][1], { filename: "public/index.html" }));
});
