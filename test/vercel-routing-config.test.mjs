import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

test("Vercel preserves the Founder /app route while mapping built assets to the static output root", async () => {
  const [vercelText, viteConfig] = await Promise.all([
    readFile(new URL("../vercel.json", import.meta.url), "utf8"),
    readFile(new URL("../vite.config.ts", import.meta.url), "utf8"),
  ]);

  const config = JSON.parse(vercelText);
  assert.equal(config.$schema, "https://openapi.vercel.sh/vercel.json");
  assert.match(viteConfig, /base:\s*"\/app\/"\s*,/);

  assert.deepEqual(config.rewrites, [
    { source: "/app/assets/:path*", destination: "/assets/:path*" },
    { source: "/app/", destination: "/" },
    { source: "/app", destination: "/" },
  ]);
});
