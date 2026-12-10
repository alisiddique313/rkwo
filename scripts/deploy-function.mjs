import { spawnSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const PROJECT_REF = "dcxirumcxijiteheyfvk";

function loadEnv(filePath) {
  if (!existsSync(filePath)) return;
  for (const line of readFileSync(filePath, "utf8").split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eq = trimmed.indexOf("=");
    if (eq === -1) continue;
    const key = trimmed.slice(0, eq).trim();
    let value = trimmed.slice(eq + 1).trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    if (!(key in process.env)) process.env[key] = value;
  }
}

loadEnv(resolve(root, ".env"));
loadEnv(resolve(root, "apps/web/.env"));
loadEnv(resolve(root, "apps/web/.env.local"));

// SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY are auto-injected by Supabase Edge Functions.
// Do not set secrets whose names start with SUPABASE_ (CLI rejects them).
const rpc = process.env.SEPOLIA_RPC_URL || "https://rpc.sepolia.org";
const confirmations = process.env.SEPOLIA_MIN_CONFIRMATIONS || "1";

function run(args) {
  const result = spawnSync("pnpm", ["exec", "supabase", ...args], {
    cwd: root,
    stdio: "inherit",
    shell: true,
  });
  if ((result.status ?? 1) !== 0) process.exit(result.status ?? 1);
}

run([
  "functions",
  "deploy",
  "rkwo-api",
  `--remote=${PROJECT_REF}`,
  "--no-verify-jwt",
  "--yes",
]);

run([
  "secrets",
  "set",
  `--remote=${PROJECT_REF}`,
  "--yes",
  `SEPOLIA_RPC_URL=${rpc}`,
  `SEPOLIA_MIN_CONFIRMATIONS=${confirmations}`,
]);

console.log("Deployed rkwo-api. Edge runtime already provides SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY.");
