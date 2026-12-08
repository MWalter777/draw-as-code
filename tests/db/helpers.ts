import pg from 'pg';
import { createHash, randomUUID } from 'node:crypto';

const url = process.env.DATABASE_URL;
if (!url) throw new Error('DATABASE_URL is not set: run `npm run test:db`');

export const pool = new pg.Pool({ connectionString: url, max: 30 });

/** Runs `fn` in one transaction as a signed-in user (uid) or as an anonymous visitor (null). */
export async function as<T>(uid: string | null, fn: (c: pg.PoolClient) => Promise<T>): Promise<T> {
  const c = await pool.connect();
  try {
    await c.query('begin');
    await c.query(`set local role ${uid ? 'authenticated' : 'anon'}`);
    await c.query("select set_config('request.jwt.claims', $1, true)", [JSON.stringify(uid ? { sub: uid, role: 'authenticated' } : { role: 'anon' })]);
    const r = await fn(c);
    await c.query('commit');
    return r;
  } catch (e) {
    await c.query('rollback').catch(() => {});
    throw e;
  } finally {
    c.release();
  }
}

export const asService = <T>(fn: (c: pg.PoolClient) => Promise<T>) => withRole('service_role', fn);

async function withRole<T>(role: string, fn: (c: pg.PoolClient) => Promise<T>): Promise<T> {
  const c = await pool.connect();
  try {
    await c.query('begin');
    await c.query(`set local role ${role}`);
    const r = await fn(c);
    await c.query('commit');
    return r;
  } catch (e) {
    await c.query('rollback').catch(() => {});
    throw e;
  } finally {
    c.release();
  }
}

/** Creates an auth user the way Supabase Auth would (the signup trigger runs). */
export async function createUser(opts: { email?: string; confirmed?: boolean; name?: string } = {}): Promise<{ id: string; email: string }> {
  const email = opts.email ?? `u-${randomUUID().slice(0, 8)}@example.test`;
  const r = await pool.query(
    'insert into auth.users (email, email_confirmed_at, raw_user_meta_data) values ($1, $2, $3) returning id',
    [email, opts.confirmed === false ? null : new Date(), JSON.stringify({ full_name: opts.name ?? 'Ada Lovelace' })],
  );
  return { id: r.rows[0].id, email };
}

export async function defaultProject(uid: string): Promise<string> {
  const r = await pool.query('select id from public.projects where owner_id = $1 and is_default', [uid]);
  return r.rows[0].id;
}

export async function newProject(uid: string, name = 'Extra', visibility: 'public' | 'private' = 'private'): Promise<string> {
  return as(uid, async (c) => (await c.query('insert into public.projects (owner_id, name, visibility) values ($1, $2, $3) returning id', [uid, name, visibility])).rows[0].id);
}

export const diagramJson = (name = 'D', pad = 0) => JSON.stringify({ version: 1, id: 'x', name, direction: 'LR', nodes: [], groups: [], edges: [], flows: [], ...(pad ? { pad: 'x'.repeat(pad) } : {}) });

export async function createDiagram(uid: string, project: string, opts: { id?: string; name?: string; content?: string; local?: string } = {}) {
  return as(uid, async (c) => (await c.query('select * from public.create_diagram($1, $2, $3, $4::json, $5)', [opts.id ?? randomUUID(), project, opts.name ?? 'D', opts.content ?? diagramJson(), opts.local ?? null])).rows[0]);
}

export async function sqlState(p: Promise<unknown>): Promise<string | undefined> {
  try { await p; return undefined; } catch (e) { return (e as { code?: string }).code ?? 'unknown'; }
}

export const sha256 = (s: string) => createHash('sha256').update(s, 'utf8').digest('hex');
