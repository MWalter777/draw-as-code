/**
 * Ports: what the application core needs from the outside world. The core depends only on
 * these interfaces; src/infrastructure/supabase implements them with Supabase. A NestJS
 * backend would provide the same implementations through its own DI container.
 *
 * Repositories are request-scoped and act AS THE CALLER (the Supabase implementation uses
 * the caller's JWT), so Row Level Security in the database still applies to every read and
 * write: the checks in the use cases are a first line, the database is the last one.
 * Quotas are enforced atomically by the database (triggers with row locks) inside create
 * operations; the core never tries to simulate a transaction.
 */
import type { Collaborator, DiagramMeta, InvitationCheck, ProjectRole, ReportInvitationCheck, ReportMeta, Visibility } from '../contracts/dto';
import type { Diagram } from '../model/types';
import type { Entitlements } from './plans/entitlements';

export interface ProjectRecord {
  id: string;
  name: string;
  visibility: Visibility;
  isDefault: boolean;
  ownerId: string;
  createdAt: string;
  updatedAt: string;
}

export interface ProjectRepository {
  /** Projects the user owns or belongs to, with their role. */
  listForUser(userId: string): Promise<{ project: ProjectRecord; role: ProjectRole }[]>;
  /** A project the caller may read, or null (private projects of others look missing). */
  find(id: string): Promise<ProjectRecord | null>;
  /** The caller's role in a project ('owner' | 'editor' | 'viewer'), or null. */
  roleOf(projectId: string): Promise<ProjectRole | null>;
  /** Atomic: fails with `project_limit` when the account is full. */
  create(ownerId: string, input: { name: string; visibility: Visibility }): Promise<ProjectRecord>;
  /** Owner only; null when there is no such project of this owner. Default must stay public (`default_project`). */
  update(id: string, ownerId: string, patch: { name?: string; visibility?: Visibility }): Promise<ProjectRecord | null>;
  /** Deletes the project and its diagrams; false when nothing was deleted. */
  remove(id: string, ownerId: string): Promise<boolean>;
}

export interface DiagramRecord extends DiagramMeta {
  /** Stored JSON as-is; the core sanitizes it before returning it. */
  content: unknown;
  lastMutationId: string | null;
}

export type SaveStatus = 'saved' | 'duplicate' | 'conflict' | 'not_found' | 'forbidden';

export interface DiagramRepository {
  /** Metadata (no content) of the diagrams in these projects, newest first. */
  listMeta(projectIds: string[]): Promise<DiagramMeta[]>;
  find(id: string): Promise<DiagramRecord | null>;
  /**
   * Atomic and idempotent: the same id (or the same sourceLocalId for the same user) returns
   * the existing diagram with created=false. Fails with `diagram_limit`, `too_large`,
   * `forbidden`, `id_taken` or `not_found`.
   */
  create(input: { id: string; projectId: string; name: string; content: Diagram; sourceLocalId: string | null }): Promise<{ id: string; projectId: string; version: number; created: boolean; updatedAt: string }>;
  /** Compare-and-set on the version; a repeated mutationId answers `duplicate`. */
  save(input: { id: string; baseVersion: number; mutationId: string; name: string; content: Diagram }): Promise<{ status: SaveStatus; version: number | null; updatedAt: string | null }>;
  /** Project owner only (enforced by the database); false when nothing was deleted. */
  remove(id: string): Promise<boolean>;
}

export interface MembershipRepository {
  list(projectId: string): Promise<Collaborator[]>;
  /** Atomic collaborator limit (`collaborator_limit`). Only the hash of the secret token is stored. */
  createInvitation(input: { projectId: string; email: string; role: 'viewer' | 'editor'; tokenHash: string; invitedBy: string }): Promise<'created' | 'already_invited'>;
  changeRole(projectId: string, userId: string, role: 'viewer' | 'editor'): Promise<boolean>;
  removeMember(projectId: string, userId: string): Promise<boolean>;
  revokeInvitation(projectId: string, invitationId: string, at: Date): Promise<boolean>;
  /** Replaces a pending invitation's link hash and restarts its 14 days; the invited email, or null. */
  renewInvitation(projectId: string, invitationId: string, tokenHash: string): Promise<string | null>;
  /** Atomic: checks the token, expiry and the caller's verified email; returns the project id. */
  accept(token: string): Promise<string>;
  /** For the invitation page: is this link pending, and is it for the caller's account? */
  check(token: string): Promise<InvitationCheck>;
}

export interface ReportRecord extends ReportMeta {
  ownerId: string;
  /** Stored JSON as-is; the core sanitizes it before returning it. */
  content: unknown;
}

/** Reports and their teams. Acts as the caller: the database decides who reads and writes. */
export interface ReportRepository {
  /** Reports the caller owns or was invited to (metadata only), newest first. */
  listMine(): Promise<ReportMeta[]>;
  /** A report the caller may read (its own, shared with it, or public), or null. */
  find(id: string): Promise<ReportRecord | null>;
  /** Atomic report limit (`report_limit`); idempotent on the id (created=false when it existed). */
  create(input: { id: string; ownerId: string; title: string; visibility: Visibility; content: unknown }): Promise<{ created: boolean }>;
  /** Compare-and-set on the version; a repeated mutationId answers `duplicate`. */
  save(input: { id: string; baseVersion: number; mutationId: string; title: string; content: unknown }): Promise<{ status: SaveStatus; version: number | null; updatedAt: string | null }>;
  /** Owner only; false when nothing changed. */
  setVisibility(id: string, visibility: Visibility): Promise<boolean>;
  /** Owner only; false when nothing was deleted. */
  remove(id: string): Promise<boolean>;
  collaborators(id: string): Promise<Collaborator[]>;
  createInvitation(input: { reportId: string; email: string; role: 'viewer' | 'editor'; tokenHash: string; invitedBy: string }): Promise<'created' | 'already_invited'>;
  changeRole(reportId: string, userId: string, role: 'viewer' | 'editor'): Promise<boolean>;
  removeMember(reportId: string, userId: string): Promise<boolean>;
  revokeInvitation(reportId: string, invitationId: string, at: Date): Promise<boolean>;
  renewInvitation(reportId: string, invitationId: string, tokenHash: string): Promise<string | null>;
  accept(token: string): Promise<string>;
  check(token: string): Promise<ReportInvitationCheck>;
}

export interface AccountIdentity { id: string; email: string | null; providers: string[] }

export interface AccountRepository {
  /** The caller as confirmed by the identity provider right now (not just the token). */
  identity(): Promise<AccountIdentity | null>;
  profile(userId: string): Promise<{ firstName: string | null; lastName: string | null } | null>;
  latestTermsVersion(userId: string): Promise<string | null>;
  hasAcceptedTerms(userId: string, version: string): Promise<boolean>;
  /** Idempotent; the acceptance time is set by the database. */
  acceptTerms(userId: string, version: string): Promise<void>;
}

/** Privileged identity operations (service role). Null when the server has no service key. */
export interface AccountAdmin {
  deleteUser(userId: string): Promise<void>;
}

export interface DatabaseProbe {
  /** True when the database answers within its timeout. Never throws. */
  ping(): Promise<boolean>;
}

/** Everything a use case may need, built once per request by the transport adapter. */
export interface CloudServices {
  projects: ProjectRepository;
  diagrams: DiagramRepository;
  memberships: MembershipRepository;
  reports: ReportRepository;
  accounts: AccountRepository;
  accountAdmin: AccountAdmin | null;
  /** Version of the terms that must be accepted before writing. */
  termsVersion: string;
  /** What the user's plan allows (server-side; Free for everyone today). */
  entitlements(userId: string): Entitlements;
}
