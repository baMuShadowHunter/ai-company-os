import { stdin, stdout } from "node:process";
import { StringDecoder } from "node:string_decoder";
import { hashArgon2idOwnerPassword } from "../src/infrastructure/security/argon2id-owner-password.ts";

if (!stdin.isTTY || typeof stdin.setRawMode !== "function" || !stdout.isTTY) {
  process.stderr.write("Run this command directly in a terminal so the password can be entered without echo.\n");
  process.exit(1);
}

function readHidden(label) {
  return new Promise((resolve, reject) => {
    const decoder = new StringDecoder("utf8");
    let value = "";
    stdout.write(label);
    stdin.setRawMode(true);
    stdin.resume();
    const finish = (error) => {
      stdin.off("data", onData);
      stdin.setRawMode(false);
      stdin.pause();
      stdout.write("\n");
      if (error) reject(error);
      else resolve(value);
    };
    const onData = (buffer) => {
      const chunk = decoder.write(buffer);
      for (const character of chunk) {
        if (character === "\u0003") return finish(new Error("Cancelled."));
        if (character === "\r" || character === "\n") return finish();
        if (character === "\u007f" || character === "\b") {
          const points = Array.from(value);
          points.pop();
          value = points.join("");
          stdout.write("\b \b");
          continue;
        }
        if (character >= " " && character !== "\u007f") {
          value += character;
          stdout.write("•");
        }
      }
    };
    stdin.on("data", onData);
  });
}

try {
  const password = await readHidden("Enter a new owner password (minimum 12 characters): ");
  const confirmation = await readHidden("Confirm the new owner password: ");
  if (password !== confirmation) throw new Error("The passwords do not match.");
  const hash = await hashArgon2idOwnerPassword(password);
  process.stdout.write("\nOWNER_PASSWORD_HASH=" + hash + "\n");
} catch (error) {
  process.stderr.write((error instanceof Error ? error.message : "Could not create the password hash.") + "\n");
  process.exitCode = 1;
}
