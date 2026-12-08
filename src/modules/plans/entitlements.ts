/**
 * Plans and what they allow. The single source of the limits used by the API, the UI and the
 * tests. The database enforces the same numbers atomically (supabase/migrations: triggers
 * with row locks); a unit test checks that the migration and this table agree.
 *
 * Only the Free plan exists today. A paid plan would add an entry here and a row-level plan
 * lookup (see docs/architecture/future-nestjs-migration.md, "Subscriptions").
 */
export type PlanId = 'free';

export interface Entitlements {
  plan: PlanId;
  /** Projects per account, the automatic Default project included. */
  maxProjects: number;
  /** Diagrams in the Default project. */
  defaultProjectDiagrams: number;
  /** Diagrams in each other project. */
  projectDiagrams: number;
  /** Collaborators (members + pending invitations) per project. */
  maxCollaborators: number;
  /** Size of one diagram as compact UTF-8 JSON. */
  maxDiagramBytes: number;
  /** Reports per account. */
  maxReports: number;
  /** Size of one report (its diagrams included) as compact UTF-8 JSON. */
  maxReportBytes: number;
  /** Collaborators (members + pending invitations) per report. */
  maxReportCollaborators: number;
}

export const PLANS: Readonly<Record<PlanId, Readonly<Entitlements>>> = {
  free: {
    plan: 'free',
    maxProjects: 3,
    defaultProjectDiagrams: 5,
    projectDiagrams: 3,
    maxCollaborators: 3,
    maxDiagramBytes: 2 * 1024 * 1024,
    maxReports: 5,
    maxReportBytes: 1024 * 1024,
    maxReportCollaborators: 3,
  },
};

/** Diagrams a visitor without an account can keep in one browser (not a plan: no account). */
export const GUEST_DIAGRAM_LIMIT = 5;

export function entitlementsFor(plan: PlanId = 'free'): Entitlements {
  return { ...PLANS[plan] };
}

export const diagramLimitOf = (e: Entitlements, isDefault: boolean) => (isDefault ? e.defaultProjectDiagrams : e.projectDiagrams);

/** Most diagrams one account can hold: a full Default project plus full other projects (Free: 5 + 2 × 3 = 11). */
export const maxDiagramsPerAccount = (e: Entitlements) => e.defaultProjectDiagrams + (e.maxProjects - 1) * e.projectDiagrams;
