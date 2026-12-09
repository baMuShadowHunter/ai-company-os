export interface OwnerSessionCookieOptions {
  readonly name: string;
  readonly secure: boolean;
  readonly maxAgeSeconds: number;
}

export function readOwnerSessionCookie(cookieHeader: string | string[] | undefined, cookieName: string): string | null {
  if (typeof cookieHeader !== "string" || cookieHeader.length > 8192 ||
      !/^[A-Za-z0-9_-]{1,80}$/.test(cookieName)) return null;
  for (const part of cookieHeader.split(";")) {
    const separator = part.indexOf("=");
    if (separator < 0) continue;
    if (part.slice(0, separator).trim() !== cookieName) continue;
    const value = part.slice(separator + 1).trim();
    return /^[A-Za-z0-9_-]{43}$/.test(value) ? value : null;
  }
  return null;
}

export function ownerSessionSetCookie(token: string, options: OwnerSessionCookieOptions): string {
  if (!/^[A-Za-z0-9_-]{43}$/.test(token)) throw new TypeError("An opaque owner session token is required.");
  const name = options.name;
  if (!/^[A-Za-z0-9_-]{1,80}$/.test(name)) throw new TypeError("A valid owner session cookie name is required.");
  if (!Number.isSafeInteger(options.maxAgeSeconds) || options.maxAgeSeconds < 1) throw new TypeError("A valid cookie lifetime is required.");
  return [
    name + "=" + token,
    "Path=/",
    "HttpOnly",
    "SameSite=Strict",
    "Max-Age=" + options.maxAgeSeconds,
    ...(options.secure ? ["Secure"] : []),
  ].join("; ");
}

export function clearOwnerSessionCookie(options: Pick<OwnerSessionCookieOptions, "name" | "secure">): string {
  if (!/^[A-Za-z0-9_-]{1,80}$/.test(options.name)) throw new TypeError("A valid owner session cookie name is required.");
  return [
    options.name + "=",
    "Path=/",
    "HttpOnly",
    "SameSite=Strict",
    "Max-Age=0",
    ...(options.secure ? ["Secure"] : []),
  ].join("; ");
}
