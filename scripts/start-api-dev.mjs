// Keep the Vite dev server and the legacy Fastify origin on one browser origin.
// This preserves the existing localStorage namespace while moving the API to a second port.
process.env.PORT ||= "4318";
await import("../src/interfaces/http/server.ts");
