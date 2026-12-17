import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const fromRepo = (relative) => new URL("../" + relative, import.meta.url);

test("production Compose exposes the API only on host loopback", async () => {
  const compose = await readFile(fromRepo("compose.yaml"), "utf8");
  assert.equal((compose.match(/127\.0\.0\.1:4317:4317/g) ?? []).length, 1);
  assert.doesNotMatch(compose, /0\.0\.0\.0:4317/);
});

test("Windows host bootstrap requires restricted TLS database URL and refuses unsafe port mappings", async () => {
  const script = await readFile(fromRepo("scripts/start-private-host.ps1"), "utf8");
  assert.match(script, /company_os_backend/);
  assert.match(script, /sslmode=/);
  assert.match(script, /verify-full/);
  assert.match(script, /host_ip -ne "127\.0\.0\.1"/);
  assert.match(script, /GET \/api\/v1\/workspace|api\/v1\/workspace/);
  assert.doesNotMatch(script, /supabase(?:\.cmd)?\s+db\s+push|migration\s+up/i);
});

test("Tailscale endpoint setup enables Serve only after typed private-device confirmation", async () => {
  const script = await readFile(fromRepo("scripts/enable-private-serve.ps1"), "utf8");
  assert.match(script, /I CONFIRM PRIVATE DEVICE POLICY/);
  assert.match(script, /tailscale serve --bg http:\/\/127\.0\.0\.1:4317/);
  assert.doesNotMatch(script, /&\s*tailscale\s+funnel\s+(?:--|on\b|enable\b|true\b)/i);
  assert.match(script, /funnel status/i);
});

test("Supabase export helper clearly marks managed schemas and restore limitations", async () => {
  const script = await readFile(fromRepo("scripts/export-supabase-app-snapshot.ps1"), "utf8");
  assert.match(script, /"auth schema"/);
  assert.match(script, /"storage schema"/);
  assert.match(script, /fullProjectPhysicalBackup = \$false/);
  assert.match(script, /not a full Supabase project backup/i);
  assert.doesNotMatch(script, /supabase\s+db\s+push|supabase\s+migration\s+up/i);
});
