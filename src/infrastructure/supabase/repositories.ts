/**
 * Supabase implementations of the core's ports (src/modules/ports.ts). Every repository is
 * built with the CALLER's client (their JWT), so Row Level Security applies; atomic rules
 * live in the database (triggers and RPCs in supabase/migrations). Database rows are mapped
 * to core records here: nothing outside this folder sees a Supabase type or column name.
 */
import type { SupabaseClient } from '@supabase/supabase-js';
import type { Collaborator, DiagramMeta, InvitationCheck, ProjectRole, ReportInvitationCheck, ReportMeta, ReportRole } from '../../contracts/dto';
import type {
  AccountAdmin, AccountRepository, DatabaseProbe, DiagramRecord, DiagramRepository, MembershipRepository,
  ProjectRecord, ProjectRepository, ReportRecord, ReportRepository, SaveStatus,
} from '../../modules/ports';
import { fail } from '../../modules/shared/errors';
import { fromDb, must } from './errors';

interface ProjectRow { id: string; name: string; visibility: 'public' | 'private'; is_default: boolean; owner_id: string; created_at: string; updated_at: string }
interface DiagramRow { id: string; project_id: string; name: string; version: number; size_bytes: number; updated_at: string }

const PROJECT_COLS = 'id, name, visibility, is_default, owner_id, created_at, updated_at';
const DIAGRAM_META_COLS = 'id, project_id, name, version, size_bytes, updated_at';

const toProject = (r: ProjectRow): ProjectRecord => ({
  id: r.id, name: r.name, visibility: r.visibility, isDefault: r.is_default, ownerId: r.owner_id, createdAt: r.created_at, updatedAt: r.updated_at,
});
const toMeta = (r: DiagramRow): DiagramMeta => ({
  id: r.id, projectId: r.project_id, name: r.name, version: r.version, sizeBytes: r.size_bytes, updatedAt: r.updated_at,
});

export class SupabaseProjectRepository implements ProjectRepository {
  constructor(private sb: SupabaseClient) {}

  async listForUser(userId: string) {
    const [own, member] = await Promise.all([
      this.sb.from('projects').select(PROJECT_COLS).eq('owner_id', userId).order('is_default', { ascending: false }).order('created_at'),
      this.sb.from('project_members').select('role, projects!inner(' + PROJECT_COLS + ')').eq('user_id', userId),
    ]);
    return [
      ...(must(own) as unknown as ProjectRow[]).map((r) => ({ project: toProject(r), role: 'owner' as ProjectRole })),
      ...(must(member) as unknown as { role: ProjectRole; projects: ProjectRow }[]).map((m) => ({ project: toProject(m.projects), role: m.role })),
    ];
  }

  async find(id: string) {
    const r = must(await this.sb.from('projects').select(PROJECT_COLS).eq('id', id).maybeSingle());
    return r ? toProject(r as ProjectRow) : null;
  }

  async roleOf(projectId: string) {
    return (must(await this.sb.rpc('project_role', { p_project: projectId })) as ProjectRole | null) ?? null;
  }

  async create(ownerId: string, input: { name: string; visibility: 'public' | 'private' }) {
    return toProject(must(await this.sb.from('projects').insert({ owner_id: ownerId, name: input.name, visibility: input.visibility }).select(PROJECT_COLS).single()) as ProjectRow);
  }

  async update(id: string, ownerId: string, patch: { name?: string; visibility?: 'public' | 'private' }) {
    const rows = must(await this.sb.from('projects').update(patch).eq('id', id).eq('owner_id', ownerId).select(PROJECT_COLS)) as ProjectRow[] | null;
    return rows?.length ? toProject(rows[0]) : null;
  }

  async remove(id: string, ownerId: string) {
    const rows = must(await this.sb.from('projects').delete().eq('id', id).eq('owner_id', ownerId).select('id'));
    return !!rows?.length;
  }
}

export class SupabaseDiagramRepository implements DiagramRepository {
  constructor(private sb: SupabaseClient) {}

  async listMeta(projectIds: string[]) {
    if (!projectIds.length) return [];
    return (must(await this.sb.from('diagrams').select(DIAGRAM_META_COLS).in('project_id', projectIds).order('updated_at', { ascending: false })) as DiagramRow[]).map(toMeta);
  }

  async find(id: string): Promise<DiagramRecord | null> {
    const r = must(await this.sb.from('diagrams').select(DIAGRAM_META_COLS + ', content, last_mutation_id').eq('id', id).maybeSingle()) as (DiagramRow & { content: unknown; last_mutation_id: string | null }) | null;
    return r ? { ...toMeta(r), content: r.content, lastMutationId: r.last_mutation_id } : null;
  }

  async create(input: Parameters<DiagramRepository['create']>[0]) {
    const r = must(await this.sb.rpc('create_diagram', { p_id: input.id, p_project: input.projectId, p_name: input.name, p_content: input.content, p_source_local_id: input.sourceLocalId }).single()) as
      { id: string; project_id: string; version: number; created: boolean; updated_at: string } | null;
    if (!r) throw fail('server_error');
    return { id: r.id, projectId: r.project_id, version: r.version, created: r.created, updatedAt: r.updated_at };
  }

  async save(input: Parameters<DiagramRepository['save']>[0]) {
    const r = must(await this.sb.rpc('save_diagram', { p_id: input.id, p_base_version: input.baseVersion, p_mutation_id: input.mutationId, p_name: input.name, p_content: input.content }).single()) as
      { status: string; version: number | null; updated_at: string | null };
    const known: SaveStatus[] = ['saved', 'duplicate', 'conflict', 'not_found', 'forbidden'];
    return { status: known.includes(r.status as SaveStatus) ? (r.status as SaveStatus) : 'forbidden', version: r.version, updatedAt: r.updated_at };
  }

  async remove(id: string) {
    return !!must(await this.sb.from('diagrams').delete().eq('id', id).select('id'))?.length;
  }
}

export class SupabaseMembershipRepository implements MembershipRepository {
  constructor(private sb: SupabaseClient) {}

  async list(projectId: string): Promise<Collaborator[]> {
    return ((must(await this.sb.rpc('project_collaborators', { p_project: projectId })) ?? []) as Record<string, string | null>[]).map((r) => ({
      kind: r.kind as Collaborator['kind'], userId: r.user_id, invitationId: r.invitation_id, email: r.email ?? '',
      role: r.role as Collaborator['role'], createdAt: r.created_at ?? '', expiresAt: r.expires_at,
    }));
  }

  async createInvitation(input: Parameters<MembershipRepository['createInvitation']>[0]) {
    const { error } = await this.sb.from('project_invitations').insert({ project_id: input.projectId, email: input.email, role: input.role, token_hash: input.tokenHash, invited_by: input.invitedBy });
    if (error?.code === '23505') return 'already_invited' as const;
    if (error) throw fromDb(error);
    return 'created' as const;
  }

  async changeRole(projectId: string, userId: string, role: 'viewer' | 'editor') {
    return !!must(await this.sb.from('project_members').update({ role }).eq('project_id', projectId).eq('user_id', userId).select('user_id'))?.length;
  }

  async removeMember(projectId: string, userId: string) {
    return !!must(await this.sb.from('project_members').delete().eq('project_id', projectId).eq('user_id', userId).select('user_id'))?.length;
  }

  async revokeInvitation(projectId: string, invitationId: string, at: Date) {
    return !!must(await this.sb.from('project_invitations').update({ revoked_at: at.toISOString() }).eq('project_id', projectId).eq('id', invitationId).is('accepted_at', null).select('id'))?.length;
  }

  async renewInvitation(projectId: string, invitationId: string, tokenHash: string) {
    return (must(await this.sb.rpc('renew_project_invitation', { p_project: projectId, p_invitation: invitationId, p_token_hash: tokenHash })) as string | null) ?? null;
  }

  async accept(token: string) {
    return must(await this.sb.rpc('accept_project_invitation', { p_token: token })) as string;
  }

  async check(token: string): Promise<InvitationCheck> {
    const rows = must(await this.sb.rpc('check_project_invitation', { p_token: token })) as { status: InvitationCheck['status']; invited_email: string | null; project_name: string | null }[];
    const r = rows?.[0];
    return r ? { status: r.status, invitedEmail: r.invited_email, projectName: r.project_name } : { status: 'invalid', invitedEmail: null, projectName: null };
  }
}

const toCollaborator = (r: Record<string, string | null>): Collaborator => ({
  kind: r.kind as Collaborator['kind'], userId: r.user_id, invitationId: r.invitation_id, email: r.email ?? '',
  role: r.role as Collaborator['role'], createdAt: r.created_at ?? '', expiresAt: r.expires_at,
});

interface ReportRow { id: string; title: string; visibility: 'public' | 'private'; owner_id: string; content: unknown; version: number; created_at: string; updated_at: string }

export class SupabaseReportRepository implements ReportRepository {
  constructor(private sb: SupabaseClient) {}

  async listMine(): Promise<ReportMeta[]> {
    const rows = (must(await this.sb.rpc('my_reports')) ?? []) as { id: string; title: string; visibility: 'public' | 'private'; role: ReportRole; owner_email: string | null; size_bytes: number; version: number; created_at: string; updated_at: string }[];
    return rows.map((r) => ({ id: r.id, title: r.title, visibility: r.visibility, role: r.role, ownerEmail: r.owner_email, sizeBytes: r.size_bytes, version: r.version, createdAt: r.created_at, updatedAt: r.updated_at }));
  }

  async find(id: string): Promise<ReportRecord | null> {
    const r = must(await this.sb.from('reports').select('id, title, visibility, owner_id, content, version, created_at, updated_at').eq('id', id).maybeSingle()) as ReportRow | null;
    if (!r) return null;
    const role = (must(await this.sb.rpc('report_role', { p_report: id })) as ReportRole | null) ?? 'reader';
    return {
      id: r.id, title: r.title, visibility: r.visibility, role, ownerId: r.owner_id, ownerEmail: null,
      sizeBytes: new TextEncoder().encode(JSON.stringify(r.content)).length, version: r.version, createdAt: r.created_at, updatedAt: r.updated_at, content: r.content,
    };
  }

  async create(input: Parameters<ReportRepository['create']>[0]) {
    const { error } = await this.sb.from('reports').insert({ id: input.id, owner_id: input.ownerId, title: input.title, visibility: input.visibility, content: input.content });
    if (!error) return { created: true };
    if (error.code === '23505') {
      // A retry of the same request: fine if that report is the caller's.
      const existing = await this.find(input.id);
      if (existing?.ownerId === input.ownerId) return { created: false };
      throw fail('id_taken');
    }
    throw fromDb(error);
  }

  async save(input: Parameters<ReportRepository['save']>[0]) {
    const r = must(await this.sb.rpc('save_report', { p_id: input.id, p_base_version: input.baseVersion, p_mutation_id: input.mutationId, p_title: input.title, p_content: input.content }).single()) as
      { status: string; version: number | null; updated_at: string | null };
    const known: SaveStatus[] = ['saved', 'duplicate', 'conflict', 'not_found', 'forbidden'];
    return { status: known.includes(r.status as SaveStatus) ? (r.status as SaveStatus) : 'forbidden', version: r.version, updatedAt: r.updated_at };
  }

  async setVisibility(id: string, visibility: 'public' | 'private') {
    return !!must(await this.sb.from('reports').update({ visibility }).eq('id', id).select('id'))?.length;
  }

  async remove(id: string) {
    return !!must(await this.sb.from('reports').delete().eq('id', id).select('id'))?.length;
  }

  async collaborators(id: string) {
    return ((must(await this.sb.rpc('report_collaborators', { p_report: id })) ?? []) as Record<string, string | null>[]).map(toCollaborator);
  }

  async createInvitation(input: Parameters<ReportRepository['createInvitation']>[0]) {
    const { error } = await this.sb.from('report_invitations').insert({ report_id: input.reportId, email: input.email, role: input.role, token_hash: input.tokenHash, invited_by: input.invitedBy });
    if (error?.code === '23505') return 'already_invited' as const;
    if (error) throw fromDb(error);
    return 'created' as const;
  }

  async changeRole(reportId: string, userId: string, role: 'viewer' | 'editor') {
    return !!must(await this.sb.from('report_members').update({ role }).eq('report_id', reportId).eq('user_id', userId).select('user_id'))?.length;
  }

  async removeMember(reportId: string, userId: string) {
    return !!must(await this.sb.from('report_members').delete().eq('report_id', reportId).eq('user_id', userId).select('user_id'))?.length;
  }

  async revokeInvitation(reportId: string, invitationId: string, at: Date) {
    return !!must(await this.sb.from('report_invitations').update({ revoked_at: at.toISOString() }).eq('report_id', reportId).eq('id', invitationId).is('accepted_at', null).select('id'))?.length;
  }

  async renewInvitation(reportId: string, invitationId: string, tokenHash: string) {
    return (must(await this.sb.rpc('renew_report_invitation', { p_report: reportId, p_invitation: invitationId, p_token_hash: tokenHash })) as string | null) ?? null;
  }

  async accept(token: string) {
    return must(await this.sb.rpc('accept_report_invitation', { p_token: token })) as string;
  }

  async check(token: string): Promise<ReportInvitationCheck> {
    const rows = must(await this.sb.rpc('check_report_invitation', { p_token: token })) as { status: ReportInvitationCheck['status']; invited_email: string | null; report_title: string | null }[];
    const r = rows?.[0];
    return r ? { status: r.status, invitedEmail: r.invited_email, reportTitle: r.report_title } : { status: 'invalid', invitedEmail: null, reportTitle: null };
  }
}

export class SupabaseAccountRepository implements AccountRepository {
  constructor(private sb: SupabaseClient) {}

  async identity() {
    const { data, error } = await this.sb.auth.getUser();
    if (error || !data.user) return null;
    return { id: data.user.id, email: data.user.email ?? null, providers: (data.user.identities ?? []).map((i) => i.provider) };
  }

  async profile(userId: string) {
    const r = must(await this.sb.from('profiles').select('first_name, last_name').eq('id', userId).maybeSingle()) as { first_name: string | null; last_name: string | null } | null;
    return r ? { firstName: r.first_name, lastName: r.last_name } : null;
  }

  async latestTermsVersion(userId: string) {
    const rows = must(await this.sb.from('terms_acceptances').select('terms_version').eq('user_id', userId).order('accepted_at', { ascending: false }).limit(1)) as { terms_version: string }[] | null;
    return rows?.[0]?.terms_version ?? null;
  }

  async hasAcceptedTerms(userId: string, version: string) {
    return !!must(await this.sb.from('terms_acceptances').select('terms_version').eq('user_id', userId).eq('terms_version', version).limit(1))?.length;
  }

  async acceptTerms(userId: string, version: string) {
    must(await this.sb.from('terms_acceptances').upsert({ user_id: userId, terms_version: version }, { onConflict: 'user_id,terms_version', ignoreDuplicates: true }));
  }
}

/** Service-role operations. Only built on the server when SUPABASE_SERVICE_ROLE_KEY is set. */
export class SupabaseAccountAdmin implements AccountAdmin {
  constructor(private service: SupabaseClient) {}
  async deleteUser(userId: string) {
    const { error } = await this.service.auth.admin.deleteUser(userId);
    if (error) {
      console.error('[cloud] account deletion failed', error.status ?? '');
      throw fail('server_error');
    }
  }
}

export class SupabaseDatabaseProbe implements DatabaseProbe {
  constructor(private anon: SupabaseClient, private timeoutMs = 4000) {}
  async ping() {
    try {
      const { data, error } = await this.anon.rpc('health').abortSignal(AbortSignal.timeout(this.timeoutMs));
      return !error && data === true;
    } catch {
      return false;
    }
  }
}
