#!/usr/bin/env node
/**
 * Database tests: starts a throwaway PostgreSQL in Docker, loads a stand-in for Supabase's
 * auth schema (supabase/tests/auth-stub.sql) and every migration, runs tests/db/*.dbtest.ts,
 * then removes the container.
 *
 *   npm run test:db                       # uses the postgres:16-alpine image
 *   DB_TEST_IMAGE=postgres:17 npm run test:db
 *   DATABASE_URL=postgres://... npm run test:db   # use an existing empty database instead
 */
import { execFileSync, spawnSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import pg from 'pg';

const root = new URL('..', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1');
const image = process.env.DB_TEST_IMAGE || 'postgres:16-alpine';
const name = `dac-db-test-${process.pid}`;
let url = process.env.DATABASE_URL;
let started = false;

function sh(cmd, args, opts = {}) {
  return execFileSync(cmd, args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], ...opts }).trim();
}

async function waitFor(connectionString) {
  for (let i = 0; i < 60; i++) {
    const c = new pg.Client({ connectionString });
    try { await c.connect(); await c.query('select 1'); await c.end(); return; } catch { await c.end().catch(() => {}); }
    await new Promise((r) => setTimeout(r, 1000));
  }
  throw new Error('database did not start');
}

async function main() {
  if (!url) {
    // A random password for a container that only listens on localhost and is removed afterwards.
    const password = randomBytes(18).toString('hex');
    sh('docker', ['run', '-d', '--rm', '--name', name, '-e', `POSTGRES_PASSWORD=${password}`, '-p', '127.0.0.1::5432', image]);
    started = true;
    const port = sh('docker', ['port', name, '5432/tcp']).split('\n')[0].split(':').pop();
    url = `postgres://postgres:${password}@127.0.0.1:${port}/postgres`;
  }
  await waitFor(url);
  const c = new pg.Client({ connectionString: url });
  await c.connect();
  await c.query(readFileSync(join(root, 'supabase/tests/auth-stub.sql'), 'utf8'));
  const dir = join(root, 'supabase/migrations');
  for (const f of readdirSync(dir).filter((f) => f.endsWith('.sql')).sort()) {
    await c.query(readFileSync(join(dir, f), 'utf8'));
    console.log('applied', f);
  }
  await c.end();
  const r = spawnSync('npx', ['vitest', 'run', '--config', 'vitest.db.config.ts', ...process.argv.slice(2)], {
    cwd: root, stdio: 'inherit', shell: process.platform === 'win32', env: { ...process.env, DATABASE_URL: url },
  });
  return r.status ?? 1;
}

let code = 1;
try { code = await main(); } catch (e) { console.error(e); }
finally { if (started) { try { sh('docker', ['rm', '-f', name]); } catch { /* already gone */ } } }
process.exit(code);
