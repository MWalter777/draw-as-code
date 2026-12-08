/**
 * In-memory implementation of the core's ports, for testing use cases without Next.js or
 * Supabase. It follows the same contract as the database (quotas, Default rules, versions,
 * idempotency, owner-only deletes), checked by the repository contract tests; the real
 * database rules are tested separately in tests/db (npm run test:db).
 */
import type { Collaborator, DiagramMeta, ProjectRole } from '../../src/contracts/dto';
import type { CloudServices, DiagramRecord, ProjectRecord, ReportRecord } from '../../src/modules/ports';
import { diagramLimitOf, entitlementsFor } from '../../src/modules/plans/entitlements';
import { fail } from '../../src/modules/shared/errors';

export interface World {
  users: Map<string, { email: string; verified: boolean; terms: string[] }>;
  projects: Map<string, ProjectRecord>;
  diagrams: Map<string, DiagramRecord & { createdBy: string; sourceLocalId: string | null }>;
  members: { projectId: string; userId: string; role: 'viewer' | 'editor' }[];
  invitations: { id: string; projectId: string; email: string; role: 'viewer' | 'editor'; tokenHash: string; acceptedAt: string | null; revokedAt: string | null }[];
  deleted: string[];
  reports: Map<string, ReportRecord & { lastMutationId: string | null }>;
  reportMembers: { reportId: string; userId: string; role: 'viewer' | 'editor' }[];
  reportInvitations: { id: string; reportId: string; email: string; role: 'viewer' | 'editor'; tokenHash: string; acceptedAt: string | null; revokedAt: string | null }[];
}

let seq = 0;
const id = () => `00000000-0000-4000-8000-${String(++seq).padStart(12, '0')}`;
const now = () => new Date(Date.UTC(2026, 11, 7, 0, 0, seq)).toISOString();

export function newWorld(): World {
  return { users: new Map(), projects: new Map(), diagrams: new Map(), members: [], invitations: [], deleted: [], reports: new Map(), reportMembers: [], reportInvitations: [] };
}

/** Like the database's new-user trigger: a profile and a public Default project. */
export function addUser(w: World, email: string, opts: { terms?: string[]; verified?: boolean } = {}): string {
  const uid = id();
  w.users.set(uid, { email, verified: opts.verified ?? true, terms: opts.terms ?? ['test-terms'] });
  const pid = id();
  w.projects.set(pid, { id: pid, name: 'Default', visibility: 'public', isDefault: true, ownerId: uid, createdAt: now(), updatedAt: now() });
  return uid;
}

/** Services acting as `caller` ('' = anonymous), like a Supabase client with that user's JWT. */
export function memoryServices(w: World, caller: string, opts: { admin?: boolean } = {}): CloudServices {
  const e = entitlementsFor('free');
  const roleOf = (projectId: string): ProjectRole | null => {
    const p = w.projects.get(projectId);
    if (!p || !caller) return null;
    if (p.ownerId === caller) return 'owner';
    return w.members.find((m) => m.projectId === projectId && m.userId === caller)?.role ?? null;
  };
  const canRead = (projectId: string) => w.projects.get(projectId)?.visibility === 'public' || !!roleOf(projectId);
  const canEdit = (projectId: string) => ['owner', 'editor'].includes(roleOf(projectId) ?? '');
  const collaborators = (projectId: string) =>
    w.members.filter((m) => m.projectId === projectId).length + w.invitations.filter((i) => i.projectId === projectId && !i.acceptedAt && !i.revokedAt).length;
  const meta = (d: DiagramRecord): DiagramMeta => ({ id: d.id, projectId: d.projectId, name: d.name, version: d.version, sizeBytes: d.sizeBytes, updatedAt: d.updatedAt });

  return {
    termsVersion: 'test-terms',
    entitlements: () => e,
    accountAdmin: opts.admin === false ? null : { async deleteUser(uid) { w.deleted.push(uid); w.users.delete(uid); } },
    projects: {
      async listForUser(uid) {
        return [...w.projects.values()].filter((p) => p.ownerId === uid || w.members.some((m) => m.projectId === p.id && m.userId === uid))
          .map((project) => ({ project, role: project.ownerId === uid ? 'owner' as const : w.members.find((m) => m.projectId === project.id && m.userId === uid)!.role }));
      },
      async find(pid) { return canRead(pid) ? { ...w.projects.get(pid)! } : null; },
      async roleOf(pid) { return roleOf(pid); },
      async create(ownerId, input) {
        if (ownerId !== caller) throw fail('forbidden');
        if ([...w.projects.values()].filter((p) => p.ownerId === ownerId).length >= e.maxProjects) throw fail('project_limit');
        const p: ProjectRecord = { id: id(), name: input.name, visibility: input.visibility, isDefault: false, ownerId, createdAt: now(), updatedAt: now() };
        w.projects.set(p.id, p);
        return { ...p };
      },
      async update(pid, ownerId, patch) {
        const p = w.projects.get(pid);
        if (!p || p.ownerId !== ownerId || ownerId !== caller) return null;
        if (p.isDefault && patch.visibility === 'private') throw fail('default_project');
        Object.assign(p, patch, { updatedAt: now() });
        return { ...p };
      },
      async remove(pid, ownerId) {
        const p = w.projects.get(pid);
        if (!p || p.ownerId !== ownerId || ownerId !== caller || p.isDefault) return false;
        w.projects.delete(pid);
        for (const [k, d] of w.diagrams) if (d.projectId === pid) w.diagrams.delete(k);
        return true;
      },
    },
    diagrams: {
      async listMeta(ids) { return [...w.diagrams.values()].filter((d) => ids.includes(d.projectId) && canRead(d.projectId)).map(meta); },
      async find(did) { const d = w.diagrams.get(did); return d && canRead(d.projectId) ? { ...d } : null; },
      async create(input) {
        const existing = w.diagrams.get(input.id) ?? [...w.diagrams.values()].find((d) => input.sourceLocalId && d.createdBy === caller && d.sourceLocalId === input.sourceLocalId);
        if (existing) {
          if (existing.createdBy !== caller) throw fail('id_taken');
          return { id: existing.id, projectId: existing.projectId, version: existing.version, created: false, updatedAt: existing.updatedAt };
        }
        const p = w.projects.get(input.projectId);
        if (!p || !canRead(p.id)) throw fail('not_found');
        if (!canEdit(p.id)) throw fail('forbidden');
        if ([...w.diagrams.values()].filter((d) => d.projectId === p.id).length >= diagramLimitOf(e, p.isDefault)) throw fail('diagram_limit');
        const bytes = new TextEncoder().encode(JSON.stringify(input.content)).length;
        if (bytes > e.maxDiagramBytes) throw fail('too_large');
        const d = { id: input.id, projectId: p.id, name: input.name, version: 1, sizeBytes: bytes, updatedAt: now(), content: input.content, lastMutationId: null, createdBy: caller, sourceLocalId: input.sourceLocalId };
        w.diagrams.set(d.id, d);
        return { id: d.id, projectId: d.projectId, version: 1, created: true, updatedAt: d.updatedAt };
      },
      async save(input) {
        const d = w.diagrams.get(input.id);
        if (!d || !canRead(d.projectId)) return { status: 'not_found', version: null, updatedAt: null };
        if (!canEdit(d.projectId)) return { status: 'forbidden', version: null, updatedAt: null };
        if (d.lastMutationId === input.mutationId) return { status: 'duplicate', version: d.version, updatedAt: d.updatedAt };
        if (d.version !== input.baseVersion) return { status: 'conflict', version: d.version, updatedAt: d.updatedAt };
        Object.assign(d, { name: input.name, content: input.content, version: d.version + 1, lastMutationId: input.mutationId, updatedAt: now(), sizeBytes: new TextEncoder().encode(JSON.stringify(input.content)).length });
        return { status: 'saved', version: d.version, updatedAt: d.updatedAt };
      },
      async remove(did) {
        const d = w.diagrams.get(did);
        if (!d || roleOf(d.projectId) !== 'owner') return false;
        return w.diagrams.delete(did);
      },
    },
    memberships: {
      async list(pid) {
        return [
          ...w.members.filter((m) => m.projectId === pid).map((m): Collaborator => ({ kind: 'member', userId: m.userId, invitationId: null, email: w.users.get(m.userId)?.email ?? '', role: m.role, createdAt: now(), expiresAt: null })),
          ...w.invitations.filter((i) => i.projectId === pid && !i.acceptedAt && !i.revokedAt).map((i): Collaborator => ({ kind: 'invitation', userId: null, invitationId: i.id, email: i.email, role: i.role, createdAt: now(), expiresAt: null })),
        ];
      },
      async createInvitation(input) {
        if (roleOf(input.projectId) !== 'owner') throw fail('forbidden');
        if (w.invitations.some((i) => i.projectId === input.projectId && i.email === input.email && !i.acceptedAt && !i.revokedAt)) return 'already_invited';
        if (collaborators(input.projectId) >= e.maxCollaborators) throw fail('collaborator_limit');
        w.invitations.push({ id: id(), projectId: input.projectId, email: input.email, role: input.role, tokenHash: input.tokenHash, acceptedAt: null, revokedAt: null });
        return 'created';
      },
      async changeRole(pid, uid, role) { const m = w.members.find((x) => x.projectId === pid && x.userId === uid); if (!m) return false; m.role = role; return true; },
      async removeMember(pid, uid) { const n = w.members.length; w.members = w.members.filter((m) => !(m.projectId === pid && m.userId === uid)); return w.members.length < n; },
      async revokeInvitation(pid, iid, at) { const i = w.invitations.find((x) => x.projectId === pid && x.id === iid && !x.acceptedAt); if (!i) return false; i.revokedAt = at.toISOString(); return true; },
      async renewInvitation(pid, iid, hash) {
        const i = w.invitations.find((x) => x.projectId === pid && x.id === iid && !x.acceptedAt && !x.revokedAt);
        if (!i) return null;
        i.tokenHash = hash;
        return i.email;
      },
      async check(token) {
        const { sha256Hex } = await import('../../src/modules/memberships/use-cases');
        const hash = await sha256Hex(token);
        const inv = w.invitations.find((i) => i.tokenHash === hash && !i.acceptedAt && !i.revokedAt);
        const u = w.users.get(caller);
        if (!inv || !u) return { status: 'invalid' as const, invitedEmail: null, projectName: null };
        const masked = `${inv.email[0]}•••@${inv.email.split('@')[1]}`;
        const projectName = w.projects.get(inv.projectId)?.name ?? null;
        const status = u.email !== inv.email ? 'wrong_account' as const : !u.verified ? 'unverified' as const : 'ok' as const;
        return { status, invitedEmail: masked, projectName };
      },
      async accept(token) {
        const { sha256Hex } = await import('../../src/modules/memberships/use-cases');
        const hash = await sha256Hex(token);
        const u = w.users.get(caller);
        const inv = w.invitations.find((i) => i.tokenHash === hash && !i.acceptedAt && !i.revokedAt);
        if (!inv || !u || !u.verified || u.email !== inv.email) throw fail('invitation_invalid');
        inv.acceptedAt = now();
        w.members.push({ projectId: inv.projectId, userId: caller, role: inv.role });
        return inv.projectId;
      },
    },
    reports: memoryReports(w, caller),
    accounts: {
      async identity() { const u = w.users.get(caller); return u ? { id: caller, email: u.email, providers: ['google'] } : null; },
      async profile() { return { firstName: 'Test', lastName: null }; },
      async latestTermsVersion(uid) { return w.users.get(uid)?.terms.at(-1) ?? null; },
      async hasAcceptedTerms(uid, v) { return !!w.users.get(uid)?.terms.includes(v); },
      async acceptTerms(uid, v) { const u = w.users.get(uid); if (u && !u.terms.includes(v)) u.terms.push(v); },
    },
  };
}

/** Reports with the database's rules: 5 per owner, 3 collaborators, owner-only team and audience, CAS saves. */
function memoryReports(w: World, caller: string): CloudServices['reports'] {
  const role = (rid: string) => {
    const r = w.reports.get(rid);
    if (!r || !caller) return null;
    if (r.ownerId === caller) return 'owner' as const;
    return w.reportMembers.find((m) => m.reportId === rid && m.userId === caller)?.role ?? null;
  };
  const isOwner = (rid: string) => role(rid) === 'owner';
  const seats = (rid: string) => w.reportMembers.filter((m) => m.reportId === rid).length + w.reportInvitations.filter((i) => i.reportId === rid && !i.acceptedAt && !i.revokedAt).length;
  const hash = async (t: string) => (await import('../../src/modules/memberships/use-cases')).sha256Hex(t);
  return {
    async listMine() {
      return [...w.reports.values()].filter((r) => role(r.id))
        .map(({ ownerId, content: _c, lastMutationId: _m, ...meta }) => ({ ...meta, role: role(meta.id)!, ownerEmail: w.users.get(ownerId)?.email ?? null }));
    },
    async find(rid) {
      const r = w.reports.get(rid);
      if (!r || (r.visibility !== 'public' && !role(rid))) return null;
      return { ...r, role: role(rid) ?? 'reader' };
    },
    async create(input) {
      if (!caller || input.ownerId !== caller) throw fail('forbidden');
      const existing = w.reports.get(input.id);
      if (existing) { if (existing.ownerId === caller) return { created: false }; throw fail('id_taken'); }
      if ([...w.reports.values()].filter((r) => r.ownerId === caller).length >= 5) throw fail('report_limit');
      const t = now();
      w.reports.set(input.id, { id: input.id, ownerId: caller, title: input.title, visibility: input.visibility, content: input.content, role: 'owner', ownerEmail: null, sizeBytes: JSON.stringify(input.content).length, version: 1, createdAt: t, updatedAt: t, lastMutationId: null });
      return { created: true };
    },
    async save(input) {
      const r = w.reports.get(input.id);
      if (!r || (r.visibility !== 'public' && !role(input.id))) return { status: 'not_found' as const, version: null, updatedAt: null };
      if (!['owner', 'editor'].includes(role(input.id) ?? '')) return { status: 'forbidden' as const, version: null, updatedAt: null };
      if (r.version !== input.baseVersion) {
        return { status: r.lastMutationId === input.mutationId ? 'duplicate' as const : 'conflict' as const, version: r.version, updatedAt: r.updatedAt };
      }
      Object.assign(r, { title: input.title, content: input.content, version: r.version + 1, updatedAt: now(), lastMutationId: input.mutationId });
      return { status: 'saved' as const, version: r.version, updatedAt: r.updatedAt };
    },
    async setVisibility(rid, visibility) { const r = w.reports.get(rid); if (!r || !isOwner(rid)) return false; r.visibility = visibility; return true; },
    async remove(rid) { if (!isOwner(rid)) return false; return w.reports.delete(rid); },
    async collaborators(rid) {
      if (!isOwner(rid)) return [];
      return [
        ...w.reportMembers.filter((m) => m.reportId === rid).map((m) => ({ kind: 'member' as const, userId: m.userId, invitationId: null, email: w.users.get(m.userId)?.email ?? '', role: m.role, createdAt: now(), expiresAt: null })),
        ...w.reportInvitations.filter((i) => i.reportId === rid && !i.acceptedAt && !i.revokedAt).map((i) => ({ kind: 'invitation' as const, userId: null, invitationId: i.id, email: i.email, role: i.role, createdAt: now(), expiresAt: now() })),
      ];
    },
    async createInvitation(input) {
      if (!isOwner(input.reportId)) throw fail('forbidden');
      if (w.reportInvitations.some((i) => i.reportId === input.reportId && i.email === input.email && !i.acceptedAt && !i.revokedAt)) return 'already_invited';
      if (seats(input.reportId) >= 3) throw fail('collaborator_limit');
      w.reportInvitations.push({ id: id(), reportId: input.reportId, email: input.email, role: input.role, tokenHash: input.tokenHash, acceptedAt: null, revokedAt: null });
      return 'created';
    },
    async changeRole(reportId, userId, r) { const m = isOwner(reportId) && w.reportMembers.find((x) => x.reportId === reportId && x.userId === userId); if (!m) return false; m.role = r; return true; },
    async removeMember(reportId, userId) {
      if (!isOwner(reportId) && userId !== caller) return false;
      const i = w.reportMembers.findIndex((x) => x.reportId === reportId && x.userId === userId);
      if (i < 0) return false;
      w.reportMembers.splice(i, 1);
      return true;
    },
    async revokeInvitation(reportId, invitationId, at) {
      const inv = isOwner(reportId) && w.reportInvitations.find((i) => i.reportId === reportId && i.id === invitationId && !i.acceptedAt);
      if (!inv) return false;
      inv.revokedAt = at.toISOString();
      return true;
    },
    async renewInvitation(reportId, invitationId, tokenHash) {
      const inv = isOwner(reportId) && w.reportInvitations.find((i) => i.reportId === reportId && i.id === invitationId && !i.acceptedAt && !i.revokedAt);
      if (!inv) return null;
      inv.tokenHash = tokenHash;
      return inv.email;
    },
    async accept(token) {
      const h = await hash(token);
      const u = w.users.get(caller);
      const inv = w.reportInvitations.find((i) => i.tokenHash === h && !i.acceptedAt && !i.revokedAt);
      if (!inv || !u || !u.verified || u.email !== inv.email) throw fail('invitation_invalid');
      inv.acceptedAt = now();
      w.reportMembers.push({ reportId: inv.reportId, userId: caller, role: inv.role });
      return inv.reportId;
    },
    async check(token) {
      const h = await hash(token);
      const inv = w.reportInvitations.find((i) => i.tokenHash === h && !i.acceptedAt && !i.revokedAt);
      const u = w.users.get(caller);
      if (!inv || !u) return { status: 'invalid' as const, invitedEmail: null, reportTitle: null };
      const status = u.email !== inv.email ? 'wrong_account' as const : !u.verified ? 'unverified' as const : 'ok' as const;
      return { status, invitedEmail: `${inv.email[0]}•••@${inv.email.split('@')[1]}`, reportTitle: w.reports.get(inv.reportId)?.title ?? null };
    },
  };
}
