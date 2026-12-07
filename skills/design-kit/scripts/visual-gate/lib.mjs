// Shared helpers for the visual gate.
import { createRequire } from "node:module";
import { join } from "node:path";
import { execSync } from "node:child_process";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";

export async function loadChromium() {
  try { return (await import("playwright")).chromium; } catch {}
  try { const root = execSync("npm root -g").toString().trim(); return createRequire(join(root, "x.js"))("playwright").chromium; } catch {}
  return null;
}
export const sha256 = (file) => createHash("sha256").update(readFileSync(file)).digest("hex");
