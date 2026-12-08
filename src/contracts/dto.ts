/**
 * API contract: the JSON shapes exchanged between clients (web studio, future mobile app) and
 * the backend (/api/cloud today, possibly a NestJS service later). Plain TypeScript, no
 * framework or database types. Documented in docs/architecture/api.md.
 */
import type { Diagram } from '../model/types';
import type { Entitlements } from '../modules/plans/entitlements';

export type Visibility = 'public' | 'private';
export type ProjectRole = 'owner' | 'editor' | 'viewer';

export interface DiagramMeta {
  id: string;
  projectId: string;
  name: string;
  version: number;
  sizeBytes: number;
  updatedAt: string;
}

export interface CloudDiagram extends DiagramMeta {
  content: Diagram;
}

/** Whether an invitation link can be accepted by the signed-in account (asked before accepting). */
export interface InvitationCheck {
  status: 'ok' | 'wrong_account' | 'unverified' | 'invalid';
  /** The invited address, partly hidden (j•••@example.com); null when invalid. */
  invitedEmail: string | null;
  projectName: string | null;
}

export interface CloudProject {
  id: string;
  name: string;
  visibility: Visibility;
  isDefault: boolean;
  role: ProjectRole;
  diagramLimit: number;
  createdAt: string;
  updatedAt: string;
  diagrams: DiagramMeta[];
}

export interface CloudUser {
  id: string;
  email: string | null;
  firstName: string | null;
  lastName: string | null;
  providers: string[];
}

export interface Workspace {
  user: CloudUser;
  termsVersion: string;
  /** The version this user accepted most recently, if any. */
  termsAccepted: string | null;
  projects: CloudProject[];
  /** What this account's plan allows (evaluated on the server). Added with the modular refactor. */
  entitlements: Entitlements;
}

export interface Collaborator {
  kind: 'member' | 'invitation';
  userId: string | null;
  invitationId: string | null;
  email: string;
  role: 'viewer' | 'editor';
  createdAt: string;
  expiresAt: string | null;
}

/** One part of a report: a subtitle, a short description, free text and an optional diagram. */
export interface ReportSection {
  id: string;
  heading: string;
  description: string;
  /** Plain text: blank lines split paragraphs, lines starting with "- " are bullets. */
  body: string;
  /** A copy of a diagram taken when it was added (readers need no access to its project). */
  diagram: Diagram | null;
  /** The cloud diagram it was copied from, to refresh the copy later; null for none. */
  diagramSourceId: string | null;
}

export interface ReportContent {
  subtitle: string;
  sections: ReportSection[];
  footer: string;
}

/** 'reader' = someone else's public report. */
export type ReportRole = 'owner' | 'editor' | 'viewer' | 'reader';

export interface ReportMeta {
  id: string;
  title: string;
  visibility: Visibility;
  role: ReportRole;
  ownerEmail: string | null;
  sizeBytes: number;
  version: number;
  createdAt: string;
  updatedAt: string;
}

export interface CloudReport extends ReportMeta {
  content: ReportContent;
}

/** Same as InvitationCheck, for a report invitation. */
export interface ReportInvitationCheck {
  status: InvitationCheck['status'];
  invitedEmail: string | null;
  reportTitle: string | null;
}

/** Error codes the API returns in `{ error }`. */
export type CloudErrorCode =
  | 'unauthenticated' | 'forbidden' | 'not_found' | 'invalid' | 'too_large'
  | 'project_limit' | 'diagram_limit' | 'collaborator_limit' | 'default_project' | 'report_limit'
  | 'invitation_invalid' | 'id_taken' | 'conflict' | 'terms_required'
  | 'db_unavailable' | 'not_configured' | 'server_error';

export type SaveResult =
  | { status: 'saved' | 'duplicate'; version: number; updatedAt: string }
  | { status: 'conflict'; version: number; updatedAt: string };

export type { Entitlements } from '../modules/plans/entitlements';
