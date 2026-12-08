/**
 * Free plan limits for the UI, derived from the plan table in src/modules/plans (the single
 * source). The database enforces the same numbers.
 */
import { GUEST_DIAGRAM_LIMIT, PLANS, diagramLimitOf } from '../modules/plans/entitlements';

const FREE = PLANS.free;
export const MAX_PROJECTS = FREE.maxProjects;
export const DEFAULT_PROJECT_DIAGRAMS = FREE.defaultProjectDiagrams;
export const PROJECT_DIAGRAMS = FREE.projectDiagrams;
export const MAX_COLLABORATORS = FREE.maxCollaborators;
/** 2 MiB of UTF-8 JSON per diagram. */
export const MAX_DIAGRAM_BYTES = FREE.maxDiagramBytes;
/** Diagrams a visitor without an account can keep in this browser. */
export { GUEST_DIAGRAM_LIMIT };

export const diagramLimit = (isDefault: boolean) => diagramLimitOf(FREE, isDefault);

/** Size of a diagram as it is sent and stored: compact JSON, counted in UTF-8 bytes. */
export function serializedBytes(content: unknown): number {
  return new TextEncoder().encode(JSON.stringify(content)).length;
}

export function formatBytes(n: number): string {
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(n < 10 * 1024 ? 1 : 0)} KB`;
  return `${(n / 1024 / 1024).toFixed(2)} MB`;
}
