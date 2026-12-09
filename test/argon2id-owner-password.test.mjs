import test from "node:test";
import assert from "node:assert/strict";
import {
  hashArgon2idOwnerPassword,
  verifyArgon2idOwnerPassword,
  isValidArgon2idOwnerPasswordHash,
} from "../src/infrastructure/security/argon2id-owner-password.ts";

test("Argon2id password hashes verify without storing plaintext", async () => {
  const password = "a secure local test passphrase";
  const hash = await hashArgon2idOwnerPassword(password);
  assert.match(hash, /^\$argon2id\$v=19\$m=65536,t=3,p=1\$/);
  assert.equal(isValidArgon2idOwnerPasswordHash(hash), true);
  assert.equal(hash.includes(password), false);
  assert.equal(await verifyArgon2idOwnerPassword(password, hash), true);
  assert.equal(await verifyArgon2idOwnerPassword("a different passphrase", hash), false);
});

test("Argon2id rejects weak generation inputs and malformed hashes", async () => {
  await assert.rejects(hashArgon2idOwnerPassword("short"), /between 12 and 1024/);
  assert.equal(isValidArgon2idOwnerPasswordHash("plaintext"), false);
  assert.equal(await verifyArgon2idOwnerPassword("anything", "plaintext"), false);
});
