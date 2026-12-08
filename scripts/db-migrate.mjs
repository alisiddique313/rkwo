import { spawnSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");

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

// Prefer file values over a stale shell env (common after switching projects).
for (const key of ["SUPABASE_DB_URL", "DATABASE_URL", "SUPABASE_PROJECT_REF"]) {
  delete process.env[key];
}
loadEnv(resolve(root, ".env"));
loadEnv(resolve(root, "apps/web/.env"));
loadEnv(resolve(root, "apps/web/.env.local"));

const remote =
  process.env.SUPABASE_DB_URL ||
  process.env.DATABASE_URL ||
  process.env.SUPABASE_PROJECT_REF ||
  "dcxirumcxijiteheyfvk";

if (!/^postgres(ql)?:\/\//i.test(remote) && !process.env.SUPABASE_DB_URL) {
  console.error(`
Missing SUPABASE_DB_URL.

If direct DB host fails (IPv6), use Session/Transaction pooler URI in .env:

  SUPABASE_DB_URL=postgresql://postgres.dcxirumcxijiteheyfvk:[YOUR-PASSWORD]@aws-0-[REGION].pooler.supabase.com:6543/postgres

Then run: pnpm run db:migrate
`);
  process.exit(1);
}

const args = ["exec", "supabase", "db", "push", `--remote=${remote}`, "--yes"];
const result = spawnSync("pnpm", args, {
  cwd: root,
  stdio: "inherit",
  shell: true,
});

process.exit(result.status ?? 1);
