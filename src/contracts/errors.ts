/**
 * API error contract. Every failed request answers with this body and the status from
 * HTTP_STATUS, for example `409 { "error": "diagram_limit", "hint": "5" }`.
 * (Successful responses are the plain DTOs in ./dto; see docs/architecture/api.md for why
 * there is no `{ success, data }` envelope.)
 */
import type { CloudErrorCode } from './dto';

export type ErrorBody = { error: CloudErrorCode } & Record<string, unknown>;
export { HTTP_STATUS } from '../modules/shared/errors';
