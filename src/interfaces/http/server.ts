import { buildApiApp } from "./app.ts";

const port = Number(process.env.PORT ?? 4317);
const host = process.env.HOST ?? "127.0.0.1";

if (!Number.isInteger(port) || port < 1 || port > 65535) {
  throw new TypeError("PORT must be a valid TCP port.");
}
if (host !== "127.0.0.1" && host !== "::1" && host !== "localhost") {
  throw new Error("The local-first server only binds to loopback addresses.");
}

const app = buildApiApp({ checkReadiness: async () => true });
await app.listen({ port, host });
process.stdout.write(`Company OS is available at http://${host}:${port}\n`);

async function shutdown() {
  await app.close();
  process.exit(0);
}
process.once("SIGINT", shutdown);
process.once("SIGTERM", shutdown);
