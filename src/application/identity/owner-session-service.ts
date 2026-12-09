import { createHash, randomBytes } from "node:crypto";

export interface OwnerSessionRecord {
  readonly tokenHash: string;
  readonly createdAt: string;
  readonly expiresAt: string;
}

export interface OwnerSessionStore {
  create(record: OwnerSessionRecord): Promise<void>;
  isActive(tokenHash: string, now: string): Promise<boolean>;
  revoke(tokenHash: string, now: string): Promise<void>;
  pruneExpired(now: string): Promise<void>;
}

export interface OwnerPasswordVerifier {
  verify(password: string, encodedHash: string): Promise<boolean>;
}

export interface OwnerSessionServiceOptions {
  readonly ownerEmail: string;
  readonly passwordHash: string;
  readonly sessionStore: OwnerSessionStore;
  readonly passwordVerifier: OwnerPasswordVerifier;
  readonly sessionTtlSeconds?: number;
  readonly now?: () => Date;
  readonly createToken?: () => string;
}

export interface CreatedOwnerSession {
  readonly token: string;
  readonly expiresAt: string;
}

const TOKEN_PATTERN = /^[A-Za-z0-9_-]{43}$/;
const EMAIL_MAX_LENGTH = 254;
const PASSWORD_MAX_LENGTH = 1024;

function normalizeEmail(value: string): string {
  return value.trim().toLowerCase();
}

function hashToken(token: string): string {
  return createHash("sha256").update(token, "utf8").digest("hex");
}

/**
 * Single-owner authentication service. It deliberately knows nothing about
 * browser cookies, HTTP headers, organizations or memberships. The HTTP
 * adapter supplies a trusted owner/workspace context after this service
 * validates an opaque session token.
 */
export class OwnerSessionService {
  private readonly ownerEmail: string;
  private readonly passwordHash: string;
  private readonly store: OwnerSessionStore;
  private readonly passwordVerifier: OwnerPasswordVerifier;
  private readonly ttlSeconds: number;
  private readonly clock: () => Date;
  private readonly tokenFactory: () => string;
  private pruneCounter = 0;

  constructor(options: OwnerSessionServiceOptions) {
    if (!options || typeof options !== "object") throw new TypeError("Owner session options are required.");
    const email = normalizeEmail(options.ownerEmail ?? "");
    if (email.length === 0 || email.length > EMAIL_MAX_LENGTH || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      throw new TypeError("A valid owner email is required.");
    }
    if (typeof options.passwordHash !== "string" || options.passwordHash.length < 40 || options.passwordHash.length > 1024) {
      throw new TypeError("A valid encoded owner password hash is required.");
    }
    if (!options.sessionStore || typeof options.sessionStore.create !== "function" ||
        typeof options.sessionStore.isActive !== "function" || typeof options.sessionStore.revoke !== "function" ||
        typeof options.sessionStore.pruneExpired !== "function") {
      throw new TypeError("A complete owner session store is required.");
    }
    if (!options.passwordVerifier || typeof options.passwordVerifier.verify !== "function") {
      throw new TypeError("An owner password verifier is required.");
    }
    const ttlSeconds = options.sessionTtlSeconds ?? 60 * 60 * 24 * 7;
    if (!Number.isSafeInteger(ttlSeconds) || ttlSeconds < 60 * 60 || ttlSeconds > 60 * 60 * 24 * 30) {
      throw new TypeError("Owner sessions must expire between one hour and thirty days.");
    }
    this.ownerEmail = email;
    this.passwordHash = options.passwordHash;
    this.store = options.sessionStore;
    this.passwordVerifier = options.passwordVerifier;
    this.ttlSeconds = ttlSeconds;
    this.clock = options.now ?? (() => new Date());
    this.tokenFactory = options.createToken ?? (() => randomBytes(32).toString("base64url"));
  }

  async signIn(email: string, password: string): Promise<CreatedOwnerSession | null> {
    if (typeof email !== "string" || typeof password !== "string" ||
        email.length > EMAIL_MAX_LENGTH || password.length === 0 || Buffer.byteLength(password, "utf8") > PASSWORD_MAX_LENGTH) {
      return null;
    }

    // Verify the password even when the submitted email is wrong. This keeps
    // the owner-email check from becoming a cheap timing oracle.
    const passwordMatches = await this.passwordVerifier.verify(password, this.passwordHash);
    if (!passwordMatches || normalizeEmail(email) !== this.ownerEmail) return null;

    const token = this.tokenFactory();
    if (typeof token !== "string" || !TOKEN_PATTERN.test(token)) {
      throw new Error("The session token generator returned an invalid token.");
    }

    const now = this.clock();
    if (!(now instanceof Date) || !Number.isFinite(now.getTime())) throw new Error("The owner session clock is invalid.");
    const expiresAt = new Date(now.getTime() + this.ttlSeconds * 1000).toISOString();
    const record: OwnerSessionRecord = {
      tokenHash: hashToken(token),
      createdAt: now.toISOString(),
      expiresAt,
    };
    await this.store.create(record);

    this.pruneCounter += 1;
    if (this.pruneCounter % 25 === 0) await this.store.pruneExpired(now.toISOString());
    return { token, expiresAt };
  }

  async isSessionActive(token: string | null | undefined): Promise<boolean> {
    if (typeof token !== "string" || !TOKEN_PATTERN.test(token)) return false;
    const now = this.clock();
    if (!(now instanceof Date) || !Number.isFinite(now.getTime())) throw new Error("The owner session clock is invalid.");
    return this.store.isActive(hashToken(token), now.toISOString());
  }

  async signOut(token: string | null | undefined): Promise<void> {
    if (typeof token !== "string" || !TOKEN_PATTERN.test(token)) return;
    const now = this.clock();
    if (!(now instanceof Date) || !Number.isFinite(now.getTime())) throw new Error("The owner session clock is invalid.");
    await this.store.revoke(hashToken(token), now.toISOString());
  }
}
