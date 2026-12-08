import type { CloudErrorCode } from '../../contracts/dto';

/**
 * A business or validation failure, thrown by use cases and adapters. Transport-neutral:
 * the Next.js adapter (src/server/cloud-api.ts) turns it into an HTTP response with
 * HTTP_STATUS; a NestJS exception filter would do the same.
 */
export class AppError extends Error {
  constructor(public readonly code: CloudErrorCode, public readonly extra: Record<string, unknown> = {}) {
    super(code);
    this.name = 'AppError';
  }
  /** Kept for callers that read the HTTP status from the error itself. */
  get status(): number { return HTTP_STATUS[this.code]; }
}

export const fail = (code: CloudErrorCode, extra: Record<string, unknown> = {}) => new AppError(code, extra);

/** Part of the API contract: which HTTP status each error code is sent with. */
export const HTTP_STATUS: Readonly<Record<CloudErrorCode, number>> = {
  unauthenticated: 401, forbidden: 403, not_found: 404, invalid: 400, too_large: 413,
  project_limit: 409, diagram_limit: 409, report_limit: 409, collaborator_limit: 409, default_project: 409,
  invitation_invalid: 400, id_taken: 409, conflict: 409, terms_required: 428,
  db_unavailable: 503, not_configured: 503, server_error: 500,
};
