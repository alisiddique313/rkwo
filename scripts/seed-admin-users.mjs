/**
 * Local/dev only — creates verified Supabase Auth users for admin portal testing.
 *
 * Usage (from repo root):
 *   pnpm db:seed-users
 *
 * Requires apps/api/.env with SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY.
 * Also ensure those emails are listed in ADMIN_EMAILS / SUPER_ADMIN_EMAILS /
 * FINANCE_MANAGER_EMAILS in apps/api/.env.
 */

import { readFileSync, existsSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const envPath = resolve(root, 'apps/api/.env');

function loadEnv(path) {
  if (!existsSync(path)) {
    throw new Error(`Missing env file: ${path}`);
  }
  const env = {};
  for (const line of readFileSync(path, 'utf8').split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eq = trimmed.indexOf('=');
    if (eq === -1) continue;
    const key = trimmed.slice(0, eq).trim();
    let value = trimmed.slice(eq + 1).trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    env[key] = value;
  }
  return env;
}

const USERS = [
  {
    role: 'Admin',
    email: 'admin@rkwo.org',
    password: 'admin@123',
  },
  {
    role: 'Super Admin',
    email: 'superadmin@rkwo.org',
    password: 'superadmin@123',
  },
  {
    role: 'Finance Manager',
    email: 'finance@rkwo.org',
    password: 'finance@123',
  },
];

async function createUser(supabaseUrl, serviceRoleKey, user) {
  const res = await fetch(`${supabaseUrl}/auth/v1/admin/users`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${serviceRoleKey}`,
      apikey: serviceRoleKey,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      email: user.email,
      password: user.password,
      email_confirm: true,
      user_metadata: { role: user.role },
    }),
  });

  const body = await res.json().catch(() => ({}));

  if (res.ok) {
    return { status: 'created', id: body.id ?? body.user?.id };
  }

  const message = String(body.msg || body.message || body.error_description || JSON.stringify(body));
  if (res.status === 422 && /already|registered|exists/i.test(message)) {
    return { status: 'exists', message };
  }

  throw new Error(`${user.email}: HTTP ${res.status} — ${message}`);
}

async function main() {
  const env = loadEnv(envPath);
  const supabaseUrl = env.SUPABASE_URL?.replace(/\/$/, '');
  const serviceRoleKey = env.SUPABASE_SERVICE_ROLE_KEY;

  if (!supabaseUrl || !serviceRoleKey) {
    throw new Error('apps/api/.env must set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY');
  }

  console.log('Seeding local/dev admin users in Supabase Auth…\n');

  for (const user of USERS) {
    const result = await createUser(supabaseUrl, serviceRoleKey, user);
    if (result.status === 'created') {
      console.log(`✓ ${user.role.padEnd(16)} ${user.email}  (created)`);
    } else {
      console.log(`• ${user.role.padEnd(16)} ${user.email}  (already exists)`);
    }
  }

  console.log('\nDone. Sign in at http://localhost:3000/admin with:');
  for (const user of USERS) {
    console.log(`  ${user.role}: ${user.email} / ${user.password}`);
  }
}

main().catch((err) => {
  console.error(err.message || err);
  process.exit(1);
});
