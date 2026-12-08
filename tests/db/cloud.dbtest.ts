import { afterAll, describe, expect, it } from 'vitest';
import { randomUUID } from 'node:crypto';
import { as, asService, createDiagram, createUser, defaultProject, diagramJson, newProject, pool, sha256, sqlState } from './helpers';

afterAll(() => pool.end());

describe('new accounts', () => {
  it('get a profile and a public Default project', async () => {
    const u = await createUser({ name: 'Grace Brewster Hopper' });
    const p = await pool.query('select first_name, last_name from public.profiles where id = $1', [u.id]);
    expect(p.rows[0]).toEqual({ first_name: 'Grace', last_name: 'Brewster Hopper' });
    const pr = await pool.query('select name, visibility, is_default from public.projects where owner_id = $1', [u.id]);
    expect(pr.rows).toEqual([{ name: 'Default', visibility: 'public', is_default: true }]);
  });
});

describe('project limits', () => {
  it('allows 3 projects per account, Default included', async () => {
    const u = await createUser();
    await newProject(u.id, 'A');
    await newProject(u.id, 'B', 'public');
    expect(await sqlState(newProject(u.id, 'C'))).toBe('DQ001');
    const n = await pool.query('select count(*)::int as n from public.projects where owner_id = $1', [u.id]);
    expect(n.rows[0].n).toBe(3);
  });

  it('holds under concurrent creation requests', async () => {
    const u = await createUser();
    const results = await Promise.allSettled(Array.from({ length: 8 }, (_, i) => newProject(u.id, `P${i}`)));
    expect(results.filter((r) => r.status === 'fulfilled')).toHaveLength(2);
    const n = await pool.query('select count(*)::int as n from public.projects where owner_id = $1', [u.id]);
    expect(n.rows[0].n).toBe(3);
  });

  it('a user cannot create a second Default project or one for somebody else', async () => {
    const u = await createUser();
    const other = await createUser();
    // is_default is not a writable column for users.
    expect(await sqlState(as(u.id, (c) => c.query("insert into public.projects (owner_id, name, is_default) values ($1, 'X', true)", [u.id])))).toBe('42501');
    expect(await sqlState(as(u.id, (c) => c.query("insert into public.projects (owner_id, name) values ($1, 'X')", [other.id])))).toBe('42501');
  });

  it('the Default project stays public and cannot be deleted; ownership cannot change', async () => {
    const u = await createUser();
    const other = await createUser();
    const d = await defaultProject(u.id);
    expect(await sqlState(as(u.id, (c) => c.query("update public.projects set visibility = 'private' where id = $1", [d])))).toBe('DQ004');
    const del = await as(u.id, (c) => c.query('delete from public.projects where id = $1', [d]));
    expect(del.rowCount).toBe(0);
    // owner_id is not an updatable column for users; the trigger also blocks it for any caller.
    expect(await sqlState(as(u.id, (c) => c.query('update public.projects set owner_id = $2 where id = $1', [d, other.id])))).toBe('42501');
    expect(await sqlState(pool.query('update public.projects set owner_id = $2 where id = $1', [d, other.id]))).toBe('DQ005');
  });

  it('other projects can switch between public and private', async () => {
    const u = await createUser();
    const p = await newProject(u.id, 'Mine', 'private');
    await as(u.id, (c) => c.query("update public.projects set visibility = 'public' where id = $1", [p]));
    expect((await pool.query('select visibility from public.projects where id = $1', [p])).rows[0].visibility).toBe('public');
  });
});

describe('diagram limits', () => {
  it('Default holds 5, other projects 3 each: 11 per account at most', async () => {
    const u = await createUser();
    const def = await defaultProject(u.id);
    const a = await newProject(u.id, 'A');
    const b = await newProject(u.id, 'B', 'public');
    for (let i = 0; i < 5; i++) await createDiagram(u.id, def);
    expect(await sqlState(createDiagram(u.id, def))).toBe('DQ002');
    for (const p of [a, b]) {
      for (let i = 0; i < 3; i++) await createDiagram(u.id, p);
      expect(await sqlState(createDiagram(u.id, p))).toBe('DQ002');
    }
    const n = await pool.query('select count(*)::int as n from public.diagrams d join public.projects p on p.id = d.project_id where p.owner_id = $1', [u.id]);
    expect(n.rows[0].n).toBe(11);
  });

  it('holds under concurrent creation requests', async () => {
    const u = await createUser();
    const p = await newProject(u.id, 'Race');
    const results = await Promise.allSettled(Array.from({ length: 10 }, () => createDiagram(u.id, p)));
    expect(results.filter((r) => r.status === 'fulfilled')).toHaveLength(3);
    const failed = results.filter((r): r is PromiseRejectedResult => r.status === 'rejected');
    expect(new Set(failed.map((r) => r.reason.code))).toEqual(new Set(['DQ002']));
  });

  it('accepts exactly 2 MiB of JSON and rejects one byte more', async () => {
    const u = await createUser();
    const p = await defaultProject(u.id);
    const base = diagramJson('S').length + ',"pad":""'.length;
    const max = 2 * 1024 * 1024;
    const ok = diagramJson('S', max - base);
    expect(Buffer.byteLength(ok)).toBe(max);
    await createDiagram(u.id, p, { content: ok });
    expect(await sqlState(createDiagram(u.id, p, { content: diagramJson('S', max - base + 1) }))).toBe('23514');
    // Multi-byte characters count as bytes, not characters.
    const accents = JSON.stringify({ version: 1, pad: 'é'.repeat(max / 2) });
    expect(await sqlState(createDiagram(u.id, p, { content: accents }))).toBe('23514');
  });
});

describe('visibility and access', () => {
  it('public projects are readable anonymously and read-only', async () => {
    const u = await createUser();
    const def = await defaultProject(u.id);
    const d = await createDiagram(u.id, def, { name: 'Public one' });
    const rows = await as(null, (c) => c.query('select name from public.diagrams where id = $1', [d.id]));
    expect(rows.rows).toEqual([{ name: 'Public one' }]);
    expect((await as(null, (c) => c.query('select name from public.projects where id = $1', [def]))).rows).toHaveLength(1);
    expect(await sqlState(as(null, (c) => c.query("update public.diagrams set name = 'x' where id = $1", [d.id])))).toBe('42501');
    expect(await sqlState(as(null, (c) => c.query('delete from public.diagrams where id = $1', [d.id])))).toBe('42501');
    // Signed-in strangers can read but not write.
    const stranger = await createUser();
    const upd = await as(stranger.id, (c) => c.query("update public.diagrams set name = 'x' where id = $1", [d.id]));
    expect(upd.rowCount).toBe(0);
    expect(await sqlState(createDiagram(stranger.id, def))).toBe('42501');
  });

  it('private projects are invisible to anonymous visitors and strangers', async () => {
    const u = await createUser();
    const p = await newProject(u.id, 'Secret plan', 'private');
    const d = await createDiagram(u.id, p, { name: 'Hidden' });
    for (const who of [null, (await createUser()).id]) {
      expect((await as(who, (c) => c.query('select * from public.projects where id = $1', [p]))).rows).toHaveLength(0);
      expect((await as(who, (c) => c.query('select * from public.diagrams where id = $1 or project_id = $2', [d.id, p]))).rows).toHaveLength(0);
      expect((await as(who, (c) => c.query("select * from public.projects where name = 'Secret plan'"))).rows).toHaveLength(0);
      expect((await as(who, (c) => c.query('select public.can_read_project($1) as ok', [p]))).rows[0].ok).toBe(false);
    }
    const stranger = await createUser();
    expect((await as(stranger.id, (c) => c.query('select * from public.project_collaborators($1)', [p]))).rows).toHaveLength(0);
  });

  it('making a project private hides its diagrams immediately', async () => {
    const u = await createUser();
    const p = await newProject(u.id, 'Flip', 'public');
    const d = await createDiagram(u.id, p);
    expect((await as(null, (c) => c.query('select 1 from public.diagrams where id = $1', [d.id]))).rows).toHaveLength(1);
    await as(u.id, (c) => c.query("update public.projects set visibility = 'private' where id = $1", [p]));
    expect((await as(null, (c) => c.query('select 1 from public.diagrams where id = $1', [d.id]))).rows).toHaveLength(0);
  });

  it('profiles and terms acceptances are private to their user', async () => {
    const u = await createUser();
    const other = await createUser();
    await as(u.id, (c) => c.query("insert into public.terms_acceptances (user_id, terms_version) values ($1, 'v1')", [u.id]));
    expect(await sqlState(as(u.id, (c) => c.query("insert into public.terms_acceptances (user_id, terms_version) values ($1, 'v1')", [other.id])))).toBe('42501');
    expect((await as(other.id, (c) => c.query('select * from public.terms_acceptances where user_id = $1', [u.id]))).rows).toHaveLength(0);
    expect((await as(other.id, (c) => c.query('select * from public.profiles where id = $1', [u.id]))).rows).toHaveLength(0);
    expect((await as(null, (c) => c.query('select 1')))).toBeTruthy();
    expect(await sqlState(as(null, (c) => c.query('select * from public.profiles')))).toBe('42501');
    // accepted_at is set by the database, not by the client.
    expect(await sqlState(as(u.id, (c) => c.query("insert into public.terms_acceptances (user_id, terms_version, accepted_at) values ($1, 'v2', '2000-01-01')", [u.id])))).toBe('42501');
  });

  it('admin functions are only callable with the service role', async () => {
    const u = await createUser();
    expect(await sqlState(as(u.id, (c) => c.query('select public.admin_overview()')))).toBe('42501');
    expect(await sqlState(as(null, (c) => c.query('select public.admin_overview()')))).toBe('42501');
    expect(await sqlState(as(u.id, (c) => c.query('select * from public.admin_teams(10, 0)')))).toBe('42501');
    expect((await asService((c) => c.query('select * from public.admin_teams(10, 0)'))).rows).toBeInstanceOf(Array);
    const r = await asService((c) => c.query('select public.admin_overview() as o'));
    expect(r.rows[0].o.users).toBeGreaterThan(0);
    const users = await asService((c) => c.query('select * from public.admin_user_counts($1)', [[u.id]]));
    expect(users.rows[0]).toMatchObject({ user_id: u.id, projects: '1', diagrams: '0' });
  });
});

describe('saving with version checks', () => {
  it('saves, recognises a retried save, and reports conflicts', async () => {
    const u = await createUser();
    const d = await createDiagram(u.id, await defaultProject(u.id));
    const m1 = randomUUID();
    const save = (base: number, m: string, name: string) => as(u.id, async (c) => (await c.query('select * from public.save_diagram($1, $2, $3, $4, $5::json)', [d.id, base, m, name, diagramJson(name)])).rows[0]);
    expect(await save(1, m1, 'v2')).toMatchObject({ status: 'saved', version: 2 });
    // The same request again (say, the response was lost): no new version, no conflict.
    expect(await save(1, m1, 'v2')).toMatchObject({ status: 'duplicate', version: 2 });
    // A save based on the old version from another device: conflict, nothing written.
    expect(await save(1, randomUUID(), 'other')).toMatchObject({ status: 'conflict', version: 2 });
    expect((await pool.query('select name, version from public.diagrams where id = $1', [d.id])).rows[0]).toEqual({ name: 'v2', version: 2 });
  });

  it('only one of two concurrent saves from the same version wins', async () => {
    const u = await createUser();
    const d = await createDiagram(u.id, await defaultProject(u.id));
    const save = (name: string) => as(u.id, async (c) => (await c.query('select * from public.save_diagram($1, 1, $2, $3, $4::json)', [d.id, randomUUID(), name, diagramJson(name)])).rows[0]);
    const results = await Promise.all(Array.from({ length: 6 }, (_, i) => save(`tab${i}`)));
    expect(results.filter((r) => r.status === 'saved')).toHaveLength(1);
    expect(results.filter((r) => r.status === 'conflict')).toHaveLength(5);
    expect((await pool.query('select version from public.diagrams where id = $1', [d.id])).rows[0].version).toBe(2);
  });

  it('clients cannot set the version themselves', async () => {
    const u = await createUser();
    const d = await createDiagram(u.id, await defaultProject(u.id));
    expect(await sqlState(as(u.id, (c) => c.query('update public.diagrams set version = 99 where id = $1', [d.id])))).toBe('42501');
  });

  it('creating is idempotent by id and by migrated local id', async () => {
    const u = await createUser();
    const p = await defaultProject(u.id);
    const id = randomUUID();
    expect(await createDiagram(u.id, p, { id })).toMatchObject({ id, created: true });
    expect(await createDiagram(u.id, p, { id })).toMatchObject({ id, created: false });
    const first = await createDiagram(u.id, p, { local: 'local-abc' });
    const again = await createDiagram(u.id, p, { local: 'local-abc' });
    expect(again).toMatchObject({ id: first.id, created: false });
    expect((await pool.query('select count(*)::int as n from public.diagrams where project_id = $1', [p])).rows[0].n).toBe(2);
    // Concurrent retries of one migration create one row.
    const q = await newProject(u.id, 'Q', 'private');
    const racing = await Promise.allSettled(Array.from({ length: 5 }, () => createDiagram(u.id, q, { local: 'local-race' })));
    expect(racing.every((r) => r.status === 'fulfilled')).toBe(true);
    expect((await pool.query("select count(*)::int as n from public.diagrams where source_local_id = 'local-race'")).rows[0].n).toBe(1);
  });

  it('another user cannot take over an existing id', async () => {
    const u = await createUser();
    const v = await createUser();
    const id = randomUUID();
    await createDiagram(u.id, await defaultProject(u.id), { id });
    expect(await sqlState(createDiagram(v.id, await defaultProject(v.id), { id }))).toBe('DQ007');
  });
});

describe('collaborators', () => {
  async function invite(owner: string, project: string, email: string, role = 'viewer', token = randomUUID()) {
    await as(owner, (c) => c.query('insert into public.project_invitations (project_id, email, role, token_hash, invited_by) values ($1, $2, $3, $4, $5)', [project, email, role, sha256(token), owner]));
    return token;
  }
  const accept = (uid: string, token: string) => as(uid, async (c) => (await c.query('select public.accept_project_invitation($1) as p', [token])).rows[0].p);

  it('viewers read, editors write, only the owner deletes', async () => {
    const owner = await createUser();
    const p = await newProject(owner.id, 'Team', 'private');
    const d = await createDiagram(owner.id, p);
    const viewer = await createUser();
    const editor = await createUser();
    expect(await accept(viewer.id, await invite(owner.id, p, viewer.email, 'viewer'))).toBe(p);
    expect(await accept(editor.id, await invite(owner.id, p, editor.email, 'editor'))).toBe(p);

    expect((await as(viewer.id, (c) => c.query('select 1 from public.diagrams where id = $1', [d.id]))).rows).toHaveLength(1);
    expect((await as(viewer.id, (c) => c.query("update public.diagrams set name = 'v' where id = $1", [d.id]))).rowCount).toBe(0);
    expect(await sqlState(createDiagram(viewer.id, p))).toBe('42501');
    // A viewer's save is refused as forbidden, not reported as a conflict.
    const vs = await as(viewer.id, async (c) => (await c.query('select * from public.save_diagram($1, 1, $2, $3, $4::json)', [d.id, randomUUID(), 'v', diagramJson('v')])).rows[0]);
    expect(vs.status).toBe('forbidden');

    expect((await as(editor.id, (c) => c.query("update public.diagrams set name = 'e' where id = $1", [d.id]))).rowCount).toBe(1);
    await createDiagram(editor.id, p);
    expect((await as(editor.id, (c) => c.query('delete from public.diagrams where id = $1', [d.id]))).rowCount).toBe(0);
    expect((await as(owner.id, (c) => c.query('delete from public.diagrams where id = $1', [d.id]))).rowCount).toBe(1);

    // Members don't see who else is in the project or the invitations.
    expect((await as(viewer.id, (c) => c.query('select * from public.project_members where project_id = $1', [p]))).rows).toHaveLength(1);
    expect((await as(viewer.id, (c) => c.query('select * from public.project_invitations where project_id = $1', [p]))).rows).toHaveLength(0);
    expect((await as(viewer.id, (c) => c.query('select * from public.project_collaborators($1)', [p]))).rows).toHaveLength(0);
    const list = await as(owner.id, (c) => c.query('select kind, email, role from public.project_collaborators($1)', [p]));
    expect(list.rows.map((r) => r.email).sort()).toEqual([editor.email, viewer.email].sort());
    // Only the owner manages members; a member may leave.
    expect((await as(editor.id, (c) => c.query('delete from public.project_members where project_id = $1 and user_id = $2', [p, viewer.id]))).rowCount).toBe(0);
    expect((await as(viewer.id, (c) => c.query('delete from public.project_members where project_id = $1 and user_id = $2', [p, viewer.id]))).rowCount).toBe(1);
    expect(await sqlState(as(editor.id, (c) => c.query('insert into public.project_invitations (project_id, email, role, token_hash, invited_by) values ($1, $2, $3, $4, $5)', [p, 'x@example.test', 'viewer', sha256('t'), editor.id])))).toBe('42501');
  });

  it('allows 3 collaborators, counting pending invitations, also under concurrency', async () => {
    const owner = await createUser();
    const p = await newProject(owner.id, 'Crowd', 'private');
    const results = await Promise.allSettled(Array.from({ length: 6 }, (_, i) => invite(owner.id, p, `c${i}-${randomUUID().slice(0, 6)}@example.test`)));
    expect(results.filter((r) => r.status === 'fulfilled')).toHaveLength(3);
    expect(results.filter((r): r is PromiseRejectedResult => r.status === 'rejected').every((r) => r.reason.code === 'DQ003')).toBe(true);
  });

  it('an invitation only works for its own verified email, once, before it expires', async () => {
    const owner = await createUser();
    const p = await newProject(owner.id, 'Inv', 'private');
    const invited = await createUser();
    const someoneElse = await createUser();
    const token = await invite(owner.id, p, invited.email);
    expect(await sqlState(accept(someoneElse.id, token))).toBe('DQ006');
    expect(await sqlState(accept(invited.id, 'wrong-token'))).toBe('DQ006');
    expect(await accept(invited.id, token)).toBe(p);
    expect(await sqlState(accept(invited.id, token))).toBe('DQ006');

    const unverified = await createUser({ confirmed: false });
    const t2 = await invite(owner.id, p, unverified.email);
    expect(await sqlState(accept(unverified.id, t2))).toBe('DQ006');

    const late = await createUser();
    const t3 = await invite(owner.id, p, late.email);
    await pool.query("update public.project_invitations set expires_at = now() - interval '1 minute' where token_hash = $1", [sha256(t3)]);
    expect(await sqlState(accept(late.id, t3))).toBe('DQ006');
    expect(await sqlState(invite(owner.id, p, owner.email))).toBe('DQ006');
  });
});

describe('account deletion', () => {
  it('removes the user\'s projects, diagrams and memberships', async () => {
    const u = await createUser();
    const p = await newProject(u.id, 'Gone', 'private');
    await createDiagram(u.id, p);
    await createDiagram(u.id, await defaultProject(u.id));
    await pool.query('delete from auth.users where id = $1', [u.id]);
    const left = await pool.query('select (select count(*) from public.projects where owner_id = $1)::int as p, (select count(*) from public.profiles where id = $1)::int as f', [u.id]);
    expect(left.rows[0]).toEqual({ p: 0, f: 0 });
  });

  it('keeps diagrams an editor created in someone else\'s project', async () => {
    const owner = await createUser();
    const editor = await createUser();
    const p = await newProject(owner.id, 'Shared', 'private');
    const token = randomUUID();
    await as(owner.id, (c) => c.query('insert into public.project_invitations (project_id, email, role, token_hash, invited_by) values ($1, $2, $3, $4, $5)', [p, editor.email, 'editor', sha256(token), owner.id]));
    await as(editor.id, (c) => c.query('select public.accept_project_invitation($1)', [token]));
    const d = await createDiagram(editor.id, p);
    await pool.query('delete from auth.users where id = $1', [editor.id]);
    const row = await pool.query('select created_by from public.diagrams where id = $1', [d.id]);
    expect(row.rows).toEqual([{ created_by: null }]);
  });
});

describe('admin soft delete', () => {
  const svc = (sql: string, args: unknown[]) => asService((c) => c.query(sql, args));
  const visible = (uid: string, sql: string, args: unknown[]) => as(uid, async (c) => (await c.query(sql, args)).rowCount);

  it('a removed diagram disappears for everyone, frees its seat, and can be restored', async () => {
    const u = await createUser();
    const p = await newProject(u.id, 'Soft', 'public');
    const ds = [await createDiagram(u.id, p), await createDiagram(u.id, p), await createDiagram(u.id, p)];
    expect(await sqlState(createDiagram(u.id, p))).toBe('DQ002');
    await svc('select public.admin_set_diagram_deleted($1, true)', [ds[0].id]);
    expect(await visible(u.id, 'select 1 from public.diagrams where id = $1', [ds[0].id])).toBe(0);
    expect(await as(null, async (c) => (await c.query('select 1 from public.diagrams where id = $1', [ds[0].id])).rowCount)).toBe(0);
    // Saving or deleting it as the user finds nothing.
    const save = await as(u.id, async (c) => (await c.query('select * from public.save_diagram($1, 1, $2, $3, $4::json)', [ds[0].id, randomUUID(), 'x', diagramJson('x')])).rows[0]);
    expect(save.status).toBe('not_found');
    // Its seat is free again...
    const fourth = await createDiagram(u.id, p);
    // ...so restoring it would go over the limit.
    expect(await sqlState(svc('select public.admin_set_diagram_deleted($1, false)', [ds[0].id]))).toBe('DQ002');
    await svc('select public.admin_set_diagram_deleted($1, true)', [fourth.id]);
    await svc('select public.admin_set_diagram_deleted($1, false)', [ds[0].id]);
    const back = await as(u.id, async (c) => (await c.query('select version from public.diagrams where id = $1', [ds[0].id])).rows[0]);
    expect(back.version).toBe(1); // removing and restoring is not an edit
  });

  it('removing a project hides its diagrams and members; restoring brings back the same set', async () => {
    const owner = await createUser();
    const member = await createUser();
    const p = await newProject(owner.id, 'Team project');
    const d1 = await createDiagram(owner.id, p);
    const d2 = await createDiagram(owner.id, p);
    await svc('select public.admin_set_diagram_deleted($1, true)', [d2.id]); // removed earlier, on its own
    await pool.query('insert into public.project_members (project_id, user_id, role) values ($1, $2, $3)', [p, member.id, 'editor']);
    await svc('select public.admin_set_project_deleted($1, true)', [p]);
    expect(await visible(owner.id, 'select 1 from public.projects where id = $1', [p])).toBe(0);
    expect(await visible(member.id, 'select 1 from public.project_members where project_id = $1', [p])).toBe(0);
    expect(await visible(owner.id, 'select 1 from public.diagrams where id = $1', [d1.id])).toBe(0);
    // A removed project does not count: the owner can create another one.
    await newProject(owner.id, 'Replacement');
    await newProject(owner.id, 'Replacement 2');
    // Restoring it now would make 4 projects.
    expect(await sqlState(svc('select public.admin_set_project_deleted($1, false)', [p]))).toBe('DQ001');
    await pool.query("delete from public.projects where owner_id = $1 and name like 'Replacement%'", [owner.id]);
    await svc('select public.admin_set_project_deleted($1, false)', [p]);
    expect(await visible(owner.id, 'select 1 from public.diagrams where id = $1', [d1.id])).toBe(1);
    expect(await visible(owner.id, 'select 1 from public.diagrams where id = $1', [d2.id])).toBe(0); // still removed
    expect(await visible(member.id, 'select 1 from public.project_members where project_id = $1', [p])).toBe(1);
    // The Default project goes only with its user.
    expect(await sqlState(svc('select public.admin_set_project_deleted($1, true)', [await defaultProject(owner.id)]))).toBe('DQ004');
  });

  it('removing a team member takes away their access; restoring respects the seat limit', async () => {
    const owner = await createUser();
    const member = await createUser();
    const p = await newProject(owner.id, 'Private', 'private');
    const d = await createDiagram(owner.id, p);
    await pool.query('insert into public.project_members (project_id, user_id, role) values ($1, $2, $3)', [p, member.id, 'viewer']);
    expect(await visible(member.id, 'select 1 from public.diagrams where id = $1', [d.id])).toBe(1);
    await svc('select public.admin_set_member_deleted($1, $2, true)', [p, member.id]);
    expect(await visible(member.id, 'select 1 from public.diagrams where id = $1', [d.id])).toBe(0);
    expect(await as(owner.id, async (c) => (await c.query('select * from public.project_collaborators($1)', [p])).rowCount)).toBe(0);
    for (let i = 0; i < 3; i++) await pool.query('insert into public.project_members (project_id, user_id, role) values ($1, $2, $3)', [p, (await createUser()).id, 'viewer']);
    expect(await sqlState(svc('select public.admin_set_member_deleted($1, $2, false)', [p, member.id]))).toBe('DQ003');
  });

  it('removing a user hides all their data, blocks new projects, and restores exactly that set', async () => {
    const u = await createUser();
    const other = await createUser();
    const def = await defaultProject(u.id);
    const d = await createDiagram(u.id, def);
    const theirs = await newProject(other.id, 'Shared', 'private');
    await pool.query('insert into public.project_members (project_id, user_id, role) values ($1, $2, $3)', [theirs, u.id, 'editor']);
    await svc('select public.admin_set_user_deleted($1, true)', [u.id]);
    expect(await as(null, async (c) => (await c.query('select 1 from public.diagrams where id = $1', [d.id])).rowCount)).toBe(0);
    expect(await visible(u.id, 'select 1 from public.projects where id = $1', [theirs])).toBe(0);
    expect(await sqlState(newProject(u.id, 'New'))).toBe('42501');
    const o = (await svc('select public.admin_overview() as o', [])).rows[0].o;
    expect(o.removed_users).toBeGreaterThan(0);
    await svc('select public.admin_set_user_deleted($1, false)', [u.id]);
    expect(await as(null, async (c) => (await c.query('select 1 from public.diagrams where id = $1', [d.id])).rowCount)).toBe(1);
    expect(await visible(u.id, 'select 1 from public.projects where id = $1', [theirs])).toBe(1);
  });

  it('remove and restore functions are only callable with the service role', async () => {
    const u = await createUser();
    expect(await sqlState(as(u.id, (c) => c.query('select public.admin_set_user_deleted($1, true)', [u.id])))).toBe('42501');
    expect(await sqlState(as(null, (c) => c.query('select public.admin_set_project_deleted($1, true)', [randomUUID()])))).toBe('42501');
    // The preview reads content through a function, also for removed diagrams.
    const d = await createDiagram(u.id, await defaultProject(u.id), { name: 'Pre' });
    await svc('select public.admin_set_diagram_deleted($1, true)', [d.id]);
    const r = await svc('select * from public.admin_diagram_content($1)', [d.id]);
    expect(r.rows[0]).toMatchObject({ id: d.id, name: 'Pre' });
    expect(await sqlState(as(u.id, (c) => c.query('select * from public.admin_diagram_content($1)', [d.id])))).toBe('42501');
  });
});

describe('invitation check', () => {
  it('tells the invited account from another one, hiding most of the address', async () => {
    const owner = await createUser();
    const invited = await createUser({ email: `inv-${randomUUID().slice(0, 6)}@example.test` });
    const other = await createUser();
    const p = await newProject(owner.id, 'Checked', 'private');
    const token = `tok${randomUUID().replace(/-/g, '')}`;
    await as(owner.id, (c) => c.query('insert into public.project_invitations (project_id, email, role, token_hash, invited_by) values ($1, $2, $3, $4, $5)', [p, invited.email, 'viewer', sha256(token), owner.id]));
    const check = (uid: string | null, t = token) => as(uid, async (c) => (await c.query('select * from public.check_project_invitation($1)', [t])).rows[0]);
    expect(await check(invited.id)).toEqual({ status: 'ok', invited_email: `i•••@example.test`, project_name: 'Checked' });
    expect(await check(other.id)).toMatchObject({ status: 'wrong_account', invited_email: 'i•••@example.test' });
    expect(await check(other.id, 'nope-nope-nope-nope-nope')).toEqual({ status: 'invalid', invited_email: null, project_name: null });
    expect(await sqlState(check(null))).toBe('42501');
  });
});

describe('invitation renewal', () => {
  it('only the owner gets a new link for a pending invitation; the old hash stops matching', async () => {
    const svc = (sql: string, args: unknown[]) => asService((c) => c.query(sql, args));
    const owner = await createUser();
    const stranger = await createUser();
    const p = await newProject(owner.id, 'Renew', 'private');
    const oldToken = `old${randomUUID().replace(/-/g, '')}`;
    const inv = await as(owner.id, async (c) => (await c.query('insert into public.project_invitations (project_id, email, role, token_hash, invited_by) values ($1, $2, $3, $4, $5) returning id', [p, 'ren@example.test', 'viewer', sha256(oldToken), owner.id])).rows[0].id);
    const renew = (uid: string, hash: string) => as(uid, async (c) => (await c.query('select public.renew_project_invitation($1, $2, $3) as email', [p, inv, hash])).rows[0].email);
    expect(await renew(stranger.id, sha256('evil'))).toBeNull();
    const newToken = `new${randomUUID().replace(/-/g, '')}`;
    expect(await renew(owner.id, sha256(newToken))).toBe('ren@example.test');
    const row = await svc('select token_hash from public.project_invitations where id = $1', [inv]);
    expect(row.rows[0].token_hash).toBe(sha256(newToken));
    // The admin version: service role only, pending only.
    const adminToken = `adm${randomUUID().replace(/-/g, '')}`;
    expect((await svc('select public.admin_renew_invitation($1, $2) as email', [inv, sha256(adminToken)])).rows[0].email).toBe('ren@example.test');
    expect(await sqlState(as(owner.id, (c) => c.query('select public.admin_renew_invitation($1, $2)', [inv, sha256('x')])))).toBe('42501');
    await svc('update public.project_invitations set revoked_at = now() where id = $1', [inv]);
    expect(await renew(owner.id, sha256('again'))).toBeNull();
    expect((await svc('select public.admin_renew_invitation($1, $2) as email', [inv, sha256('again2')])).rows[0].email).toBeNull();
  });
});
