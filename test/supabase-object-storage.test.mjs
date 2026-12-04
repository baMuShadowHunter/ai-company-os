import assert from "node:assert/strict";
import test from "node:test";
import {
  InvalidStorageObjectKeyError,
  SupabaseObjectStorage,
  SupabaseStorageConfigurationError,
  SupabaseStorageRequestError,
} from "../src/infrastructure/storage/supabase-object-storage.ts";

const objectKey = "org/10000000-0000-4000-8000-000000000001/task/20000000-0000-4000-8000-000000000002/30000000-0000-4000-8000-000000000003/result.txt";

function response(status, body = {}, headers = {}) {
  return new Response(JSON.stringify(body), { status, headers });
}

test("requires a valid HTTPS project URL and server secret", () => {
  assert.throws(() => new SupabaseObjectStorage({ url: "not-a-url", secretKey: "secret" }), SupabaseStorageConfigurationError);
  assert.throws(() => new SupabaseObjectStorage({ url: "https://project.supabase.co", secretKey: "" }), SupabaseStorageConfigurationError);
  assert.throws(() => new SupabaseObjectStorage({ url: "http://example.com", secretKey: "secret" }), SupabaseStorageConfigurationError);
});

test("rejects keys outside the canonical organization/resource/artifact layout", async () => {
  const storage = new SupabaseObjectStorage({ url: "https://project.supabase.co", secretKey: "server-secret", fetcher: async () => response(200) });
  await assert.rejects(storage.upload("../private/file.txt", new Uint8Array([1]), "text/plain"), InvalidStorageObjectKeyError);
  await assert.rejects(storage.upload("org/not-a-uuid/task/20000000-0000-4000-8000-000000000002/30000000-0000-4000-8000-000000000003/file.txt", new Uint8Array([1]), "text/plain"), InvalidStorageObjectKeyError);
});

test("uploads only to the private bucket without upsert and keeps the secret server-side", async () => {
  let request;
  const storage = new SupabaseObjectStorage({
    url: "https://project.supabase.co/",
    secretKey: "server-secret",
    fetcher: async (url, init) => {
      request = { url: String(url), init };
      return response(200, {}, { etag: '"abc123"' });
    },
  });
  const receipt = await storage.upload(objectKey, new Uint8Array([1, 2, 3]), "text/plain");
  assert.equal(receipt.bucket, "company-private");
  assert.equal(receipt.objectKey, objectKey);
  assert.equal(receipt.etag, '"abc123"');
  assert.match(request.url, /\/storage\/v1\/object\/company-private\/org\//);
  assert.equal(request.init.method, "POST");
  assert.equal(request.init.headers["x-upsert"], "false");
  assert.equal(request.init.headers.authorization, "Bearer server-secret");
  assert.equal(request.init.headers.apikey, "server-secret");
});

test("creates a short-lived signed URL and rejects an external URL response", async () => {
  let request;
  const storage = new SupabaseObjectStorage({
    url: "https://project.supabase.co",
    secretKey: "server-secret",
    fetcher: async (url, init) => {
      request = { url: String(url), init };
      return response(200, { signedURL: "/object/sign/company-private/file?token=abc" });
    },
  });
  const signedUrl = await storage.createSignedDownloadUrl(objectKey, 120);
  assert.equal(new URL(signedUrl).origin, "https://project.supabase.co");
  assert.match(signedUrl, /\/storage\/v1\/object\/sign\/company-private/);
  assert.deepEqual(JSON.parse(request.init.body), { expiresIn: 120 });
  await assert.rejects(storage.createSignedDownloadUrl(objectKey, 29), RangeError);

  const unsafe = new SupabaseObjectStorage({
    url: "https://project.supabase.co",
    secretKey: "server-secret",
    fetcher: async () => response(200, { signedURL: "https://attacker.example/file" }),
  });
  await assert.rejects(unsafe.createSignedDownloadUrl(objectKey), SupabaseStorageRequestError);
});

test("surfaces sanitized HTTP status without leaking the response body", async () => {
  const storage = new SupabaseObjectStorage({
    url: "https://project.supabase.co",
    secretKey: "server-secret",
    fetcher: async () => new Response("sensitive provider payload", { status: 403 }),
  });
  await assert.rejects(
    storage.upload(objectKey, new Uint8Array([1]), "text/plain"),
    (error) => error instanceof SupabaseStorageRequestError && error.status === 403 && !error.message.includes("sensitive"),
  );
});
