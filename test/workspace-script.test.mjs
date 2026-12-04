import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { Script } from "node:vm";

test("founder workspace inline JavaScript parses successfully", async () => {
  const html = await readFile(new URL("../public/index.html", import.meta.url), "utf8");
  const start = html.indexOf("<script>");
  const end = html.indexOf("</script>", start);
  assert.ok(start >= 0 && end > start, "expected one inline workspace script");
  assert.doesNotThrow(() => new Script(html.slice(start + 8, end), { filename: "public/index.html" }));
});
