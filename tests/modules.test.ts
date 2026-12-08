/**
 * Application core tests: use cases run with in-memory repositories, no Next.js server and
 * no Supabase. Business rules are the real ones (src/modules); only persistence is replaced.
 */
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { ANONYMOUS, authFromClaims, requireUser, type AuthContext } from '../src/modules/shared/auth';
import { AppError, HTTP_STATUS } from '../src/modules/shared/errors';
import { PLANS, entitlementsFor, maxDiagramsPerAccount, diagramLimitOf } from '../src/modules/plans/entitlements';
import * as limits from '../src/cloud/limits';
import { acceptTerms, deleteAccount, getWorkspace } from '../src/modules/accounts/use-cases';
import { createProject, deleteProject, listProjects, updateProject } from '../src/modules/projects/use-cases';
import { createDiagram, deleteDiagram, getDiagram, saveDiagram, validateDiagramContent } from '../src/modules/diagrams/use-cases';
import { acceptInvitation, checkInvitation, inviteCollaborator, renewInvitationLink, listCollaborators, removeCollaborator, sha256Hex } from '../src/modules/memberships/use-cases';
import { checkHealth } from '../src/modules/health/use-cases';
import { parseCreateDiagram, parseInvite, parseSaveDiagram, parseUpdateProject } from '../src/contracts/requests';
import { emptyDiagram } from '../src/model/types';
import { addUser, memoryServices, newWorld, type World } from './support/memory-services';

const as = (w: World, uid: string): AuthContext => ({ userId: uid, email: w.users.get(uid)?.email ?? '', authenticated: true });
const code = async (p: Promise<unknown>) => { try { await p; return 'ok'; } catch (e) { return e instanceof AppError ? e.code : String(e); } };
const content = (name = 'D') => ({ ...emptyDiagram(name), nodes: [{ id: 'a', kind: 'box', label: 'A', x: 0, y: 0, w: 10, h: 10 }] });
let n = 0;
const did = () => `10000000-0000-4000-8000-${String(++n).padStart(12, '0')}`;

function setup() {
  const w = newWorld();
  const ana = addUser(w, 'ana@example.test');
  const s = memoryServices(w, ana);
  const defaultId = [...w.projects.values()].find((p) => p.ownerId === ana)!.id;
  return { w, ana, s, auth: as(w, ana), defaultId };
}

describe('authentication context', () => {
  it('comes only from verified claims; client-supplied ids are not part of it', () => {
    expect(authFromClaims({ sub: 'u1', email: 'a@b.c' })).toEqual({ userId: 'u1', email: 'a@b.c', authenticated: true });
    expect(authFromClaims({ email: 'a@b.c' })).toEqual(ANONYMOUS);
    expect(authFromClaims(null)).toEqual(ANONYMOUS);
    expect(() => requireUser(ANONYMOUS)).toThrow(AppError);
  });

  it('every write use case refuses anonymous callers', async () => {
    const { s, defaultId } = setup();
    const id = did();
    for (const p of [
      listProjects(s, ANONYMOUS), createProject(s, ANONYMOUS, { name: 'x', visibility: 'private' }),
      createDiagram(s, ANONYMOUS, { id, projectId: defaultId, name: 'x', content: content(), sourceLocalId: null }),
      saveDiagram(s, ANONYMOUS, id, { baseVersion: 1, mutationId: id, name: 'x', content: content() }),
      deleteDiagram(s, ANONYMOUS, id), getWorkspace(s, ANONYMOUS), deleteAccount(s, ANONYMOUS, 'DELETE'),
      inviteCollaborator(s, ANONYMOUS, defaultId, { email: 'b@x.y', role: 'viewer' }, 'https://x'),
    ]) expect(await code(p)).toBe('unauthenticated');
  });
});

describe('plans and entitlements', () => {
  it('Free: 3 projects, 5 + 3 + 3 = 11 diagrams, 3 collaborators, 2 MiB', () => {
    const e = entitlementsFor('free');
    expect([e.maxProjects, diagramLimitOf(e, true), diagramLimitOf(e, false), e.maxCollaborators, e.maxDiagramBytes]).toEqual([3, 5, 3, 3, 2097152]);
    expect(maxDiagramsPerAccount(e)).toBe(11);
  });
  it('the UI constants are derived from the plan table, not copied', () => {
    expect(limits.MAX_PROJECTS).toBe(PLANS.free.maxProjects);
    expect(limits.MAX_DIAGRAM_BYTES).toBe(PLANS.free.maxDiagramBytes);
    expect(limits.diagramLimit(true)).toBe(PLANS.free.defaultProjectDiagrams);
  });
  it('the database migration enforces the same numbers', () => {
    const sql = readFileSync('supabase/migrations/20261207000000_cloud_projects.sql', 'utf8');
    const f = PLANS.free;
    expect(sql).toContain(`select case when p_is_default then ${f.defaultProjectDiagrams} else ${f.projectDiagrams} end`);
    expect(sql).toMatch(new RegExp(`where owner_id = new\\.owner_id\\) >= ${f.maxProjects} then`));
    expect(sql).toContain(`if used >= ${f.maxCollaborators} then`);
    expect(sql).toContain(`octet_length(content::text) <= ${f.maxDiagramBytes}`);
  });
  it('the workspace tells clients their entitlements', async () => {
    const { s, auth } = setup();
    expect((await getWorkspace(s, auth)).entitlements).toEqual(PLANS.free);
  });
});

describe('terms', () => {
  it('writes need the current terms; accepting records only the current version', async () => {
    const w = newWorld();
    const ben = addUser(w, 'ben@example.test', { terms: [] });
    const s = memoryServices(w, ben);
    expect(await code(createProject(s, as(w, ben), { name: 'P', visibility: 'private' }))).toBe('terms_required');
    expect(await code(acceptTerms(s, as(w, ben), { version: 'old' }))).toBe('invalid');
    await acceptTerms(s, as(w, ben), { version: 'test-terms' });
    expect(await code(createProject(s, as(w, ben), { name: 'P', visibility: 'private' }))).toBe('ok');
  });
});

describe('projects', () => {
  it('at most 3 projects per account, Default included', async () => {
    const { s, auth } = setup();
    await createProject(s, auth, { name: 'Two', visibility: 'private' });
    await createProject(s, auth, { name: 'Three', visibility: 'public' });
    expect(await code(createProject(s, auth, { name: 'Four', visibility: 'private' }))).toBe('project_limit');
  });

  it('Default stays public and cannot be deleted; deleting needs the exact name', async () => {
    const { s, auth, defaultId } = setup();
    expect(await code(updateProject(s, auth, defaultId, { visibility: 'private' }))).toBe('default_project');
    expect(await code(deleteProject(s, auth, defaultId, 'Default'))).toBe('default_project');
    const p = await createProject(s, auth, { name: 'Work', visibility: 'private' });
    expect(await code(deleteProject(s, auth, p.id, 'work'))).toBe('invalid');
    expect(await code(deleteProject(s, auth, p.id, 'Work'))).toBe('ok');
  });

  it('only the owner changes a project; others see it as missing', async () => {
    const { w, s, auth } = setup();
    const p = await createProject(s, auth, { name: 'Private', visibility: 'private' });
    const eve = addUser(w, 'eve@example.test');
    const se = memoryServices(w, eve);
    expect(await code(updateProject(se, as(w, eve), p.id, { name: 'Mine' }))).toBe('not_found');
    expect(await code(deleteProject(se, as(w, eve), p.id, 'Private'))).toBe('not_found');
    expect((await listProjects(se, as(w, eve))).map((x) => x.name)).toEqual(['Default']);
  });
});

describe('diagrams', () => {
  it('per-project limits add up to 11 per account', async () => {
    const { s, auth, defaultId } = setup();
    const two = await createProject(s, auth, { name: 'Two', visibility: 'private' });
    const three = await createProject(s, auth, { name: 'Three', visibility: 'private' });
    let made = 0;
    for (const [pid, room] of [[defaultId, 5], [two.id, 3], [three.id, 3]] as const) {
      for (let i = 0; i < room; i++) { await createDiagram(s, auth, { id: did(), projectId: pid, name: `d${i}`, content: content(), sourceLocalId: null }); made++; }
      expect(await code(createDiagram(s, auth, { id: did(), projectId: pid, name: 'extra', content: content(), sourceLocalId: null }))).toBe('diagram_limit');
    }
    expect(made).toBe(11);
  });

  it('size is measured on the server in UTF-8 bytes; over 2 MiB is refused, never truncated', () => {
    const e = { ...PLANS.free, maxDiagramBytes: 400 };
    const small = validateDiagramContent(content(), 'x', e);
    expect(small.bytes).toBe(new TextEncoder().encode(JSON.stringify(small.content)).length);
    const multibyte = { ...content(), nodes: [{ id: 'a', kind: 'box', label: '日本'.repeat(60), x: 0, y: 0, w: 1, h: 1 }] };
    expect(JSON.stringify(validateDiagramContent({ ...content(), nodes: [] }, 'x', e).content).length).toBeLessThan(400);
    try { validateDiagramContent(multibyte, 'x', e); throw new Error('should fail'); } catch (err) {
      expect((err as AppError).code).toBe('too_large');
      expect((err as AppError).extra).toMatchObject({ limit: 400 });
    }
  });

  it('creating is idempotent by id and by guest source id (safe migration retries)', async () => {
    const { s, auth, defaultId, w } = setup();
    const id = did();
    const first = await createDiagram(s, auth, { id, projectId: defaultId, name: 'A', content: content(), sourceLocalId: 'local-1' });
    const retry = await createDiagram(s, auth, { id, projectId: defaultId, name: 'A', content: content(), sourceLocalId: 'local-1' });
    const again = await createDiagram(s, auth, { id: did(), projectId: defaultId, name: 'A', content: content(), sourceLocalId: 'local-1' });
    expect([first.created, retry.created, again.created]).toEqual([true, false, false]);
    expect(again.id).toBe(id);
    expect(w.diagrams.size).toBe(1);
  });

  it('saves use optimistic concurrency: stale versions conflict, retries are duplicates', async () => {
    const { s, auth, defaultId } = setup();
    const id = did();
    await createDiagram(s, auth, { id, projectId: defaultId, name: 'A', content: content(), sourceLocalId: null });
    const m1 = did();
    expect((await saveDiagram(s, auth, id, { baseVersion: 1, mutationId: m1, name: 'A2', content: content('A2') })).version).toBe(2);
    expect((await saveDiagram(s, auth, id, { baseVersion: 1, mutationId: m1, name: 'A2', content: content('A2') })).status).toBe('duplicate');
    try { await saveDiagram(s, auth, id, { baseVersion: 1, mutationId: did(), name: 'B', content: content('B') }); throw new Error('no conflict'); } catch (e) {
      expect((e as AppError).code).toBe('conflict');
      expect((e as AppError).extra).toMatchObject({ version: 2 });
    }
  });

  it('visibility comes from the project: anonymous visitors read public diagrams only, read-only', async () => {
    const { w, s, auth, defaultId } = setup();
    const priv = await createProject(s, auth, { name: 'Secret', visibility: 'private' });
    const pub = did(); const sec = did();
    await createDiagram(s, auth, { id: pub, projectId: defaultId, name: 'Pub', content: content(), sourceLocalId: null });
    await createDiagram(s, auth, { id: sec, projectId: priv.id, name: 'Sec', content: content(), sourceLocalId: null });
    const anon = memoryServices(w, '');
    expect((await getDiagram(anon, ANONYMOUS, pub)).diagram.role).toBe('reader');
    expect(await code(getDiagram(anon, ANONYMOUS, sec))).toBe('not_found');
    const eve = addUser(w, 'eve@example.test');
    expect(await code(saveDiagram(memoryServices(w, eve), as(w, eve), pub, { baseVersion: 1, mutationId: did(), name: 'x', content: content() }))).toBe('forbidden');
  });

  it('stored and returned diagrams are sanitized', async () => {
    const { s, auth, defaultId } = setup();
    const id = did();
    await createDiagram(s, auth, { id, projectId: defaultId, name: 'X', content: { ...content(), nodes: [{ id: 'a"><script>', kind: 'box', label: 'L', x: '"><svg onload=1>', y: 0, w: 1, h: 1 }] }, sourceLocalId: null });
    const d = (await getDiagram(s, auth, id)).diagram.content;
    expect(d.nodes[0].x).toBe(0);
    expect(d.nodes[0].id).not.toMatch(/[<>"]/);
  });
});

describe('collaborators', () => {
  it('only the owner manages people; invitation links store only a hash; limit of 3', async () => {
    const { w, s, auth } = setup();
    const p = await createProject(s, auth, { name: 'Team', visibility: 'private' });
    const r = await inviteCollaborator(s, auth, p.id, { email: 'ben@example.test', role: 'editor' }, 'https://drawascode.com');
    const token = r.inviteUrl.split('/invite/')[1];
    expect(r.inviteUrl.startsWith('https://drawascode.com/invite/')).toBe(true);
    expect(w.invitations[0].tokenHash).toBe(await sha256Hex(token));
    expect(JSON.stringify(w.invitations)).not.toContain(token);
    expect(await code(inviteCollaborator(s, auth, p.id, { email: 'ben@example.test', role: 'viewer' }, 'x'))).toBe('invalid');
    await inviteCollaborator(s, auth, p.id, { email: 'c@example.test', role: 'viewer' }, 'x');
    await inviteCollaborator(s, auth, p.id, { email: 'd@example.test', role: 'viewer' }, 'x');
    expect(await code(inviteCollaborator(s, auth, p.id, { email: 'e@example.test', role: 'viewer' }, 'x'))).toBe('collaborator_limit');

    const ben = addUser(w, 'ben@example.test');
    const sb = memoryServices(w, ben);
    expect(await code(listCollaborators(sb, as(w, ben), p.id))).toBe('not_found');
    expect((await acceptInvitation(sb, as(w, ben), { token })).projectId).toBe(p.id);
    expect(await code(acceptInvitation(sb, as(w, ben), { token }))).toBe('invitation_invalid');
    // Editors edit, but still cannot manage people.
    expect(await code(removeCollaborator(sb, as(w, ben), p.id, { member: ben }))).toBe('not_found');
  });

  it('a pending invitation can get a new link; the old one stops working', async () => {
    const { w, s, auth } = setup();
    const p = await createProject(s, auth, { name: 'Team', visibility: 'private' });
    const old = (await inviteCollaborator(s, auth, p.id, { email: 'ben@example.test', role: 'editor' }, 'x')).inviteUrl.split('/invite/')[1];
    const r = await renewInvitationLink(s, auth, p.id, w.invitations[0].id, 'https://drawascode.com');
    expect(r.email).toBe('ben@example.test');
    const fresh = r.inviteUrl.split('/invite/')[1];
    expect(fresh).not.toBe(old);
    const ben = addUser(w, 'ben@example.test');
    expect(await code(acceptInvitation(memoryServices(w, ben), as(w, ben), { token: old }))).toBe('invitation_invalid');
    expect((await acceptInvitation(memoryServices(w, ben), as(w, ben), { token: fresh })).projectId).toBe(p.id);
    // Accepted: nothing left to renew. Not the owner: looks missing.
    expect(await code(renewInvitationLink(s, auth, p.id, w.invitations[0].id, 'x'))).toBe('not_found');
    expect(await code(renewInvitationLink(memoryServices(w, ben), as(w, ben), p.id, w.invitations[0].id, 'x'))).toBe('not_found');
  });

  it('an invitation only works for the invited, verified email', async () => {
    const { w, s, auth } = setup();
    const p = await createProject(s, auth, { name: 'Team', visibility: 'private' });
    const token = (await inviteCollaborator(s, auth, p.id, { email: 'ben@example.test', role: 'viewer' }, 'x')).inviteUrl.split('/invite/')[1];
    const eve = addUser(w, 'eve@example.test');
    // The page can warn before accepting: the invited address is shown partly hidden.
    expect(await checkInvitation(memoryServices(w, eve), as(w, eve), { token })).toEqual({ status: 'wrong_account', invitedEmail: 'b•••@example.test', projectName: 'Team' });
    expect(await code(acceptInvitation(memoryServices(w, eve), as(w, eve), { token }))).toBe('invitation_invalid');
    const ben = addUser(w, 'ben@example.test');
    expect((await checkInvitation(memoryServices(w, ben), as(w, ben), { token })).status).toBe('ok');
    expect((await checkInvitation(memoryServices(w, ben), as(w, ben), { token: 'x'.repeat(43) })).status).toBe('invalid');
  });
});

describe('account deletion', () => {
  it('needs the typed confirmation and a service key', async () => {
    const { w, ana, s, auth } = setup();
    expect(await code(deleteAccount(s, auth, 'delete'))).toBe('invalid');
    expect(await code(deleteAccount(memoryServices(w, ana, { admin: false }), auth, 'DELETE'))).toBe('not_configured');
    await deleteAccount(s, auth, 'DELETE');
    expect(w.deleted).toEqual([ana]);
  });
});

describe('contracts', () => {
  it('validate requests the same way for every transport', () => {
    expect(() => parseUpdateProject({})).toThrow(AppError);
    expect(parseInvite({ email: ' Ben@Example.TEST ', role: 'editor' })).toEqual({ email: 'ben@example.test', role: 'editor' });
    expect(() => parseInvite({ email: 'nope', role: 'editor' })).toThrow(AppError);
    expect(() => parseSaveDiagram({ baseVersion: 0, mutationId: did(), name: 'x', content: {} })).toThrow(AppError);
    expect(() => parseCreateDiagram({ id: 'not-a-uuid', projectId: did(), name: 'x' })).toThrow(AppError);
  });
  it('every error code has an HTTP status', () => {
    for (const s of Object.values(HTTP_STATUS)) expect(s).toBeGreaterThanOrEqual(400);
  });
});

describe('health', () => {
  it('reports the database state', async () => {
    expect(await checkHealth(null)).toEqual({ status: 'disabled' });
    expect(await checkHealth({ ping: async () => true })).toEqual({ status: 'ok' });
    expect(await checkHealth({ ping: async () => false })).toEqual({ status: 'degraded' });
  });
});
