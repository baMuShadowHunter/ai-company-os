export interface SupabaseObjectStorageConfig {
  readonly url: string;
  readonly secretKey: string;
  readonly fetcher?: StorageFetch;
}

export type StorageFetch = (
  input: string | URL | Request,
  init?: RequestInit,
) => Promise<Response>;

export interface StoredObjectReceipt {
  readonly bucket: "company-private";
  readonly objectKey: string;
  readonly etag: string | null;
}

export class SupabaseStorageConfigurationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "SupabaseStorageConfigurationError";
  }
}

export class InvalidStorageObjectKeyError extends Error {
  constructor() {
    super("A canonical organization-scoped storage object key is required.");
    this.name = "InvalidStorageObjectKeyError";
  }
}

export class SupabaseStorageRequestError extends Error {
  readonly status: number;
  readonly operation: "upload" | "sign";

  constructor(operation: "upload" | "sign", status: number) {
    super(`Supabase Storage ${operation} failed with HTTP ${status}.`);
    this.name = "SupabaseStorageRequestError";
    this.operation = operation;
    this.status = status;
  }
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

function validateObjectKey(objectKey: string): string[] {
  if (typeof objectKey !== "string" || objectKey.length > 1024) {
    throw new InvalidStorageObjectKeyError();
  }
  const parts = objectKey.split("/");
  if (
    parts.length !== 6 ||
    parts[0] !== "org" ||
    !UUID.test(parts[1] ?? "") ||
    !SLUG.test(parts[2] ?? "") ||
    !UUID.test(parts[3] ?? "") ||
    !UUID.test(parts[4] ?? "") ||
    !parts[5] ||
    parts[5] === "." ||
    parts[5] === ".." ||
    /[\\/\u0000-\u001f\u007f]/.test(parts[5]) ||
    parts[5].length > 255
  ) {
    throw new InvalidStorageObjectKeyError();
  }
  return parts;
}

function encodePath(parts: readonly string[]): string {
  return parts.map((part) => encodeURIComponent(part)).join("/");
}

/**
 * Server-only adapter for the private Company OS bucket.
 *
 * It deliberately has no public-bucket mode and never enables upsert. Callers
 * must authorize the resource before asking this adapter to upload or sign it.
 * The secret key bypasses Storage RLS, so this class must never be constructed
 * in browser code or exposed through an unguarded HTTP route.
 */
export class SupabaseObjectStorage {
  private readonly baseUrl: URL;
  private readonly secretKey: string;
  private readonly fetcher: StorageFetch;

  constructor(config: SupabaseObjectStorageConfig) {
    if (!config || typeof config !== "object") {
      throw new SupabaseStorageConfigurationError("Supabase Storage configuration is required.");
    }
    let baseUrl: URL;
    try {
      baseUrl = new URL(config.url);
    } catch {
      throw new SupabaseStorageConfigurationError("A valid Supabase project URL is required.");
    }
    if (
      (baseUrl.protocol !== "https:" && baseUrl.hostname !== "localhost" && baseUrl.hostname !== "127.0.0.1") ||
      typeof config.secretKey !== "string" ||
      !config.secretKey.trim()
    ) {
      throw new SupabaseStorageConfigurationError("HTTPS and a server-side Supabase secret key are required.");
    }
    this.baseUrl = new URL(baseUrl.origin);
    this.secretKey = config.secretKey;
    this.fetcher = config.fetcher ?? fetch;
  }

  async upload(
    objectKey: string,
    bytes: Uint8Array,
    contentType: string,
  ): Promise<StoredObjectReceipt> {
    const parts = validateObjectKey(objectKey);
    if (!(bytes instanceof Uint8Array) || bytes.byteLength === 0) {
      throw new TypeError("A non-empty file byte array is required.");
    }
    if (typeof contentType !== "string" || !/^[\w.+-]+\/[\w.+-]+(?:\s*;.*)?$/.test(contentType)) {
      throw new TypeError("A valid content type is required.");
    }

    const response = await this.fetcher(
      new URL(`/storage/v1/object/company-private/${encodePath(parts)}`, this.baseUrl),
      {
        method: "POST",
        headers: {
          apikey: this.secretKey,
          authorization: `Bearer ${this.secretKey}`,
          "content-type": contentType,
          "x-upsert": "false",
        },
        body: bytes as unknown as BodyInit,
      },
    );
    if (!response.ok) throw new SupabaseStorageRequestError("upload", response.status);
    return {
      bucket: "company-private",
      objectKey,
      etag: response.headers.get("etag"),
    };
  }

  async createSignedDownloadUrl(
    objectKey: string,
    expiresInSeconds = 300,
  ): Promise<string> {
    const parts = validateObjectKey(objectKey);
    if (
      !Number.isInteger(expiresInSeconds) ||
      expiresInSeconds < 30 ||
      expiresInSeconds > 3600
    ) {
      throw new RangeError("Signed download URLs must expire between 30 and 3600 seconds.");
    }

    const response = await this.fetcher(
      new URL(`/storage/v1/object/sign/company-private/${encodePath(parts)}`, this.baseUrl),
      {
        method: "POST",
        headers: {
          apikey: this.secretKey,
          authorization: `Bearer ${this.secretKey}`,
          "content-type": "application/json",
        },
        body: JSON.stringify({ expiresIn: expiresInSeconds }),
      },
    );
    if (!response.ok) throw new SupabaseStorageRequestError("sign", response.status);

    const payload = await response.json() as { signedURL?: unknown; signedUrl?: unknown };
    const signedPath = typeof payload.signedURL === "string"
      ? payload.signedURL
      : payload.signedUrl;
    if (typeof signedPath !== "string" || !signedPath.trim()) {
      throw new SupabaseStorageRequestError("sign", 502);
    }

    let signedUrl: URL;
    try {
      const normalizedPath = signedPath.startsWith("/object/")
        ? `/storage/v1${signedPath}`
        : signedPath;
      signedUrl = new URL(normalizedPath, this.baseUrl);
    } catch {
      throw new SupabaseStorageRequestError("sign", 502);
    }
    if (signedUrl.origin !== this.baseUrl.origin || signedUrl.protocol !== "https:" && this.baseUrl.hostname !== "localhost" && this.baseUrl.hostname !== "127.0.0.1") {
      throw new SupabaseStorageRequestError("sign", 502);
    }
    return signedUrl.toString();
  }
}
