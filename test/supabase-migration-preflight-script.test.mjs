import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const script = await readFile(new URL("../scripts/check-supabase-migrations.ps1", import.meta.url), "utf8");

test("migration preflight uses the exact reviewed 8-applied plus 4-pending inventory", () => {
  for (const version of [
    "20261204083629", "20261204090145", "20261204091518", "20261204092046",
    "20261204092259", "20261204092616", "20261204093133", "20261204100734",
    "20261209000100", "20261209000200", "20261209000300", "20261209000400",
  ]) assert.ok(script.includes(version), `missing expected migration version ${version}`);
});

test("migration preflight uses clean main and an isolated temporary CLI workdir", () => {
  assert.match(script, /\$branch -ne "main"/);
  assert.match(script, /git status --porcelain/);
  assert.match(script, /SUPABASE_WORKDIR/);
  assert.match(script, /Copy-Item/);
});

test("migration preflight can list and dry-run only; no destructive CLI command is invoked", () => {
  assert.match(script, /\("migration", "list"\)/);
  assert.match(script, /\("db", "push", "--dry-run"\)/);
  assert.doesNotMatch(script, /Invoke-SupabaseCli\s+@\("db",\s*"push"\s*\)/);
  assert.doesNotMatch(script, /Invoke-SupabaseCli\s+@\("db",\s*"reset"/);
  assert.doesNotMatch(script, /Invoke-SupabaseCli\s+@\("migration",\s*"repair"/);
});
