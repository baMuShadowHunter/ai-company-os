import { spawn } from "node:child_process";

const children = [
  {
    name: "Company OS API",
    args: ["--env-file-if-exists=.env", "scripts/start-api-dev.mjs"],
  },
  {
    name: "React workspace",
    args: ["node_modules/vite/bin/vite.js", "--host", "127.0.0.1", "--port", "4317"],
  },
];
let stopping = false;
const processes = children.map((entry) => {
  const child = spawn(process.execPath, entry.args, { stdio: "inherit", env: process.env });
  child.on("error", (error) => {
    process.stderr.write(entry.name + " failed to start: " + error.message + "\n");
    stop("SIGTERM", 1);
  });
  child.on("exit", (code) => {
    if (!stopping) {
      process.stderr.write(entry.name + " stopped unexpectedly (" + (code ?? "signal") + "). Stopping the other process.\n");
      stop("SIGTERM", code ?? 1);
    }
  });
  return child;
});

function stop(signal = "SIGTERM", exitCode = 0) {
  if (stopping) return;
  stopping = true;
  process.exitCode = exitCode;
  for (const child of processes) {
    if (child.exitCode === null && child.signalCode === null) child.kill(signal);
  }
}
process.on("SIGINT", () => stop("SIGINT"));
process.on("SIGTERM", () => stop("SIGTERM"));
