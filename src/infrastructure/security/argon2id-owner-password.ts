import { argon2, randomBytes, timingSafeEqual } from "node:crypto";
import type { OwnerPasswordVerifier } from "../../application/identity/owner-session-service.ts";

const MEMORY_KIB = 65_536;
const PASSES = 3;
const PARALLELISM = 1;
const TAG_LENGTH = 32;
const MIN_PASSWORD_BYTES = 12;
const MAX_PASSWORD_BYTES = 1024;
const PHC_PATTERN = /^\$argon2id\$v=19\$m=(\d+),t=(\d+),p=(\d+)\$([A-Za-z0-9+/]+)\$([A-Za-z0-9+/]+)$/;

interface ParsedHash {
  readonly memory: number;
  readonly passes: number;
  readonly parallelism: number;
  readonly salt: Buffer;
  readonly digest: Buffer;
}

function derive(password: string, salt: Buffer, memory: number, passes: number, parallelism: number, tagLength: number): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    argon2("argon2id", {
      message: Buffer.from(password, "utf8"),
      nonce: salt,
      memory,
      passes,
      parallelism,
      tagLength,
    }, (error, derivedKey) => {
      if (error) reject(error);
      else resolve(derivedKey);
    });
  });
}

function parseEncodedHash(encodedHash: string): ParsedHash | null {
  if (typeof encodedHash !== "string" || encodedHash.length > 1024) return null;
  const match = PHC_PATTERN.exec(encodedHash);
  if (!match) return null;
  const memory = Number(match[1]);
  const passes = Number(match[2]);
  const parallelism = Number(match[3]);
  const salt = Buffer.from(match[4], "base64");
  const digest = Buffer.from(match[5], "base64");
  if (!Number.isInteger(memory) || memory < 19_456 || memory > 262_144 ||
      !Number.isInteger(passes) || passes < 2 || passes > 6 ||
      !Number.isInteger(parallelism) || parallelism < 1 || parallelism > 4 ||
      salt.length < 16 || salt.length > 64 || digest.length < 32 || digest.length > 64) return null;
  return { memory, passes, parallelism, salt, digest };
}

export async function hashArgon2idOwnerPassword(password: string): Promise<string> {
  if (typeof password !== "string" || Buffer.byteLength(password, "utf8") < MIN_PASSWORD_BYTES ||
      Buffer.byteLength(password, "utf8") > MAX_PASSWORD_BYTES) {
    throw new TypeError("Use an owner password between 12 and 1024 UTF-8 bytes.");
  }
  const salt = randomBytes(16);
  const digest = await derive(password, salt, MEMORY_KIB, PASSES, PARALLELISM, TAG_LENGTH);
  return `$argon2id$v=19$m=${MEMORY_KIB},t=${PASSES},p=${PARALLELISM}$${salt.toString("base64").replace(/=+$/, "")}$${digest.toString("base64").replace(/=+$/, "")}`;
}

export async function verifyArgon2idOwnerPassword(password: string, encodedHash: string): Promise<boolean> {
  if (typeof password !== "string" || Buffer.byteLength(password, "utf8") > MAX_PASSWORD_BYTES) return false;
  const parsed = parseEncodedHash(encodedHash);
  if (!parsed) return false;
  const actual = await derive(password, parsed.salt, parsed.memory, parsed.passes, parsed.parallelism, parsed.digest.length);
  return actual.length === parsed.digest.length && timingSafeEqual(actual, parsed.digest);
}

export function isValidArgon2idOwnerPasswordHash(encodedHash: string): boolean {
  return parseEncodedHash(encodedHash) !== null;
}

export class Argon2idOwnerPasswordVerifier implements OwnerPasswordVerifier {
  async verify(password: string, encodedHash: string): Promise<boolean> {
    return verifyArgon2idOwnerPassword(password, encodedHash);
  }
}
