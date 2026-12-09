import { readFile } from "node:fs/promises";
import type { FastifyInstance, FastifyReply, FastifyRequest } from "fastify";
import type { OrganizationContext } from "../../application/identity/organization-context.ts";
import type { OwnerSessionService } from "../../application/identity/owner-session-service.ts";
import { clearOwnerSessionCookie, ownerSessionSetCookie, readOwnerSessionCookie } from "./owner-session-cookie.ts";

declare module "fastify" {
  interface FastifyRequest {
    organizationContext: OrganizationContext | null;
  }
}

export interface OwnerAuthenticationHttpOptions {
  readonly sessions: OwnerSessionService;
  readonly context: OrganizationContext;
  readonly cookieName: string;
  readonly secureCookies: boolean;
  readonly sessionTtlSeconds: number;
  readonly trustProxy?: boolean;
}

interface LoginBody { readonly email: string; readonly password: string; }

function requestPath(request: FastifyRequest): string {
  return new URL(request.url, "http://company-os.invalid").pathname;
}

function sessionToken(request: FastifyRequest, cookieName: string): string | null {
  return readOwnerSessionCookie(request.headers.cookie, cookieName);
}

function sameOrigin(request: FastifyRequest, requireHttps: boolean): boolean {
  const origin = request.headers.origin;
  const host = request.headers.host;
  if (typeof origin !== "string" || typeof host !== "string" || host.length === 0) return false;
  try {
    const parsed = new URL(origin);
    return parsed.host.toLowerCase() === host.toLowerCase() &&
      (!requireHttps || parsed.protocol === "https:") &&
      (parsed.protocol === "https:" || parsed.protocol === "http:");
  } catch {
    return false;
  }
}

function unauthorized(reply: FastifyReply, request: FastifyRequest, message = "A valid owner session is required.") {
  return reply.code(401).header("cache-control", "no-store").send({
    error: { code: "OWNER_SESSION_REQUIRED", message, requestId: request.id },
  });
}

export function registerOwnerAuthenticationBoundary(
  app: FastifyInstance,
  options: OwnerAuthenticationHttpOptions,
): (request: FastifyRequest, reply: FastifyReply) => Promise<void> {
  if (!options || !options.sessions || !options.context || !options.cookieName) throw new TypeError("Owner authentication configuration is incomplete.");
  app.decorateRequest("organizationContext", null);

  const failures = new Map<string, { count: number; resetAt: number }>();
  const publicPaths = new Set([
    "/login",
    "/owner-login.js",
    "/owner-login.css",
    "/api/v1/auth/login",
    "/api/v1/auth/session",
    "/api/v1/auth/logout",
    "/health/live",
    "/health/ready",
  ]);

  app.addHook("onRequest", async (request, reply) => {
    const path = requestPath(request);
    const unsafe = !["GET", "HEAD", "OPTIONS"].includes(request.method.toUpperCase());
    if (unsafe && !sameOrigin(request, options.secureCookies)) {
      return reply.code(403).send({
        error: { code: "CROSS_ORIGIN_REQUEST_REJECTED", message: "This request did not originate from the Company OS site.", requestId: request.id },
      });
    }
    if (publicPaths.has(path)) return;

    const token = sessionToken(request, options.cookieName);
    if (!await options.sessions.isSessionActive(token)) {
      reply.header("cache-control", "no-store");
      if (token) reply.header("set-cookie", clearOwnerSessionCookie({ name: options.cookieName, secure: options.secureCookies }));
      if (request.method === "GET" && (path === "/" || path === "/app" || path.startsWith("/app/"))) {
        return reply.redirect("/login?next=" + encodeURIComponent(path));
      }
      return unauthorized(reply, request);
    }
    request.organizationContext = options.context;
    reply.header("cache-control", "no-store");
  });

  app.get("/login", async (request, reply) => {
    const token = sessionToken(request, options.cookieName);
    if (await options.sessions.isSessionActive(token)) return reply.redirect("/app/");
    const html = await readFile(new URL("../../../public/owner-login.html", import.meta.url), "utf8");
    return reply.type("text/html; charset=utf-8").header("cache-control", "no-store").send(html);
  });
  app.get("/owner-login.js", async (_request, reply) => {
    const source = await readFile(new URL("../../../public/owner-login.js", import.meta.url), "utf8");
    return reply.type("text/javascript; charset=utf-8").header("cache-control", "no-store").send(source);
  });
  app.get("/owner-login.css", async (_request, reply) => {
    const source = await readFile(new URL("../../../public/owner-login.css", import.meta.url), "utf8");
    return reply.type("text/css; charset=utf-8").send(source);
  });

  app.post<{ Body: LoginBody }>("/api/v1/auth/login", {
    schema: {
      body: {
        type: "object",
        additionalProperties: false,
        required: ["email", " password".trim()],
        properties: {
          email: { type: "string", minLength: 3, maxLength: 254 },
          password: { type: "string", minLength: 1, maxLength: 1024 },
        },
      },
    },
  }, async (request, reply) => {
    const now = Date.now();
    const key = request.ip || "unknown";
    const bucket = failures.get(key);
    if (bucket && bucket.resetAt > now && bucket.count >= 5) {
      return reply.code(429).header("retry-after", String(Math.max(1, Math.ceil((bucket.resetAt - now) / 1000))))
        .send({ error: { code: "LOGIN_RATE_LIMITED", message: "Too many unsuccessful sign-in attempts. Try again later.", requestId: request.id } });
    }
    if (bucket && bucket.resetAt <= now) failures.delete(key);

    const created = await options.sessions.signIn(request.body.email, request.body.password);
    if (!created) {
      const current = failures.get(key);
      failures.set(key, current && current.resetAt > now
        ? { count: current.count + 1, resetAt: current.resetAt }
        : { count: 1, resetAt: now + 15 * 60 * 1000 });
      return reply.code(401).header("cache-control", "no-store").send({
        error: { code: "INVALID_OWNER_CREDENTIALS", message: "The email or password is incorrect.", requestId: request.id },
      });
    }
    failures.delete(key);
    if (failures.size > 10_000) {
      for (const [ip, value] of failures) if (value.resetAt <= now) failures.delete(ip);
    }
    reply.header("set-cookie", ownerSessionSetCookie(created.token, {
      name: options.cookieName,
      secure: options.secureCookies,
      maxAgeSeconds: options.sessionTtlSeconds,
    }));
    return reply.header("cache-control", "no-store").send({ authenticated: true, expiresAt: created.expiresAt });
  });

  app.get("/api/v1/auth/session", async (request, reply) => {
    const token = sessionToken(request, options.cookieName);
    if (!await options.sessions.isSessionActive(token)) {
      return reply.code(401).header("cache-control", "no-store").send({ authenticated: false });
    }
    return reply.header("cache-control", "no-store").send({
      authenticated: true,
      actor: { principalId: options.context.principalId, principalKind: options.context.principalKind },
    });
  });

  app.post("/api/v1/auth/logout", async (request, reply) => {
    const token = sessionToken(request, options.cookieName);
    await options.sessions.signOut(token);
    return reply.header("set-cookie", clearOwnerSessionCookie({ name: options.cookieName, secure: options.secureCookies }))
      .header("cache-control", "no-store").send({ authenticated: false });
  });

  return async (request, reply): Promise<void> => {
    if (!request.organizationContext) {
      unauthorized(reply, request);
      return;
    }
  };
}
