import { afterAll, describe, expect, it } from 'vitest';
import { randomUUID } from 'node:crypto';
import { as, asService, createUser, pool, sha256, sqlState } from './helpers';

afterAll(() => pool.end());

const content = (pad = 0) => JSON.stringify({ subtitle: '', sections: [{ id: 's1', heading: 'H', description: '', body: 'x'.repeat(pad), diagram: null, diagramSourceId: null }], footer: '' });

async function newReport(uid: string, visibility: 'public' | 'private' = 'private', id = randomUUID(), pad = 0) {
  await as(uid, (c) => c.query('insert into public.reports (id, owner_id, title, visibility, content) values ($1, $2, $3, $4, $5::json)', [id, uid, 'R', visibility, content(pad)]));
  return id;
}
const visible = (uid: string | null, id: string) => as(uid, async (c) => (await c.query('select id from public.reports where id = $1', [id])).rowCount);
async function invite(owner: string, report: string, email: string, role: 'viewer' | 'editor' = 'viewer') {
  const token = randomUUID() + randomUUID();
  await as(owner, (c) => c.query('insert into public.report_invitations (report_id, email, role, token_hash, invited_by) values ($1, $2, $3, $4, $5)', [report, email, role, sha256(token), owner]));
  return token;
}
const save = (uid: string, id: string, base: number, mutation = randomUUID()) =>
  as(uid, async (c) => (await c.query('select * from public.save_report($1, $2, $3, $4, $5::json)', [id, base, mutation, 'T', content()])).rows[0]);

describe('report limits', () => {
  it('allows 5 reports per account, also under concurrent requests', async () => {
    const u = await createUser();
    const results = await Promise.allSettled(Array.from({ length: 8 }, () => newReport(u.id)));
    expect(results.filter((r) => r.status === 'fulfilled')).toHaveLength(5);
    expect(await sqlState(newReport(u.id))).toBe('DQ009');
  });

  it('caps a report at 1 MiB', async () => {
    const u = await createUser();
    expect(await sqlState(newReport(u.id, 'private', randomUUID(), 1_048_576))).toBe('23514');
  });

  it('nobody creates a report for somebody else', async () => {
    const u = await createUser();
    const other = await createUser();
    expect(await sqlState(as(u.id, (c) => c.query("insert into public.reports (owner_id, title, content) values ($1, 'X', '{}')", [other.id])))).toMatch(/^(42501|DQ005)$/);
  });
});

describe('who can read and write a report', () => {
  it('private: only the owner and its team; public: anyone can read, only the team edits', async () => {
    const owner = await createUser();
    const stranger = await createUser();
    const r = await newReport(owner.id, 'private');
    expect(await visible(owner.id, r)).toBe(1);
    expect(await visible(stranger.id, r)).toBe(0);
    expect(await visible(null, r)).toBe(0);
    await as(owner.id, (c) => c.query("update public.reports set visibility = 'public' where id = $1", [r]));
    expect(await visible(stranger.id, r)).toBe(1);
    expect(await visible(null, r)).toBe(1);
    expect((await save(stranger.id, r, 1)).status).toBe('forbidden');
  });

  it('viewers read; editors save but cannot change the audience; versions conflict and repeat safely', async () => {
    const owner = await createUser();
    const viewer = await createUser();
    const editor = await createUser();
    const r = await newReport(owner.id);
    for (const [u, role] of [[viewer, 'viewer'], [editor, 'editor']] as const) {
      const token = await invite(owner.id, r, u.email, role);
      await as(u.id, (c) => c.query('select public.accept_report_invitation($1)', [token]));
    }
    expect(await visible(viewer.id, r)).toBe(1);
    expect((await save(viewer.id, r, 1)).status).toBe('forbidden');
    const m = randomUUID();
    expect(await save(editor.id, r, 1, m)).toMatchObject({ status: 'saved', version: 2 });
    expect((await save(editor.id, r, 1, m)).status).toBe('duplicate');
    expect((await save(owner.id, r, 1)).status).toBe('conflict');
    expect(await sqlState(as(editor.id, (c) => c.query("update public.reports set visibility = 'public' where id = $1", [r])))).toBe('42501');
    // Only the owner deletes.
    expect((await as(editor.id, (c) => c.query('delete from public.reports where id = $1', [r]))).rowCount).toBe(0);
    const mine = await as(viewer.id, async (c) => (await c.query('select id, role, owner_email from public.my_reports()')).rows);
    expect(mine).toEqual([{ id: r, role: 'viewer', owner_email: owner.email }]);
  });
});

describe('report teams', () => {
  it('holds 3 people at most, members and pending invitations together', async () => {
    const owner = await createUser();
    const r = await newReport(owner.id);
    for (let i = 0; i < 3; i++) await invite(owner.id, r, `p${i}-${randomUUID().slice(0, 6)}@example.test`);
    expect(await sqlState(invite(owner.id, r, 'late@example.test'))).toBe('DQ003');
  });

  it('only the invited, verified address accepts; the check says why', async () => {
    const owner = await createUser();
    const invited = await createUser();
    const other = await createUser();
    const r = await newReport(owner.id);
    const token = await invite(owner.id, r, invited.email, 'editor');
    const check = (uid: string) => as(uid, async (c) => (await c.query('select * from public.check_report_invitation($1)', [token])).rows[0]);
    expect((await check(other.id)).status).toBe('wrong_account');
    expect(await check(invited.id)).toMatchObject({ status: 'ok', report_title: 'R' });
    expect(await sqlState(as(other.id, (c) => c.query('select public.accept_report_invitation($1)', [token])))).toBe('DQ006');
    await as(invited.id, (c) => c.query('select public.accept_report_invitation($1)', [token]));
    expect((await save(invited.id, r, 1)).status).toBe('saved');
    // The collaborator list is for the owner only.
    expect((await as(invited.id, (c) => c.query('select * from public.report_collaborators($1)', [r]))).rowCount).toBe(0);
    expect((await as(owner.id, (c) => c.query('select * from public.report_collaborators($1)', [r]))).rowCount).toBe(1);
    // A member can leave.
    expect((await as(invited.id, (c) => c.query('delete from public.report_members where report_id = $1 and user_id = $2', [r, invited.id]))).rowCount).toBe(1);
    expect(await visible(invited.id, r)).toBe(0);
  });

  it('renewing a link replaces the hash, for the owner only', async () => {
    const owner = await createUser();
    const r = await newReport(owner.id);
    await invite(owner.id, r, 'renew@example.test');
    const inv = (await pool.query('select id from public.report_invitations where report_id = $1', [r])).rows[0].id;
    const hash = sha256('new-token-new-token-new');
    const stranger = await createUser();
    expect((await as(stranger.id, (c) => c.query('select public.renew_report_invitation($1, $2, $3) as e', [r, inv, hash]))).rows[0].e).toBeNull();
    expect((await as(owner.id, (c) => c.query('select public.renew_report_invitation($1, $2, $3) as e', [r, inv, hash]))).rows[0].e).toBe('renew@example.test');
  });
});

describe('admin', () => {
  it('removing a report hides it from everyone; restoring respects the limit; service role only', async () => {
    const owner = await createUser();
    const r = await newReport(owner.id, 'public');
    expect(await sqlState(as(owner.id, (c) => c.query('select public.admin_set_report_deleted($1, true)', [r])))).toBe('42501');
    await asService((c) => c.query('select public.admin_set_report_deleted($1, true)', [r]));
    expect(await visible(null, r)).toBe(0);
    expect(await visible(owner.id, r)).toBe(0);
    for (let i = 0; i < 5; i++) await newReport(owner.id);
    expect(await sqlState(asService((c) => c.query('select public.admin_set_report_deleted($1, false)', [r])))).toBe('DQ009');
    const listed = await asService(async (c) => (await c.query('select id, deleted_at from public.admin_reports(100, 0) where id = $1', [r])).rows);
    expect(listed[0].deleted_at).not.toBeNull();
  });
});
