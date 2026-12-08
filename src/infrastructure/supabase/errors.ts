import { fail, type AppError } from '../../modules/shared/errors';
import { PLANS } from '../../modules/plans/entitlements';

export interface PgError { code?: string; message?: string; details?: string | null; hint?: string | null }

/**
 * Maps a PostgREST/Postgres error to an application error. The DQ0xx codes are raised by the
 * quota and rule triggers in supabase/migrations. Unknown errors are logged without user data.
 */
export function fromDb(e: PgError | null | undefined): AppError {
  const code = e?.code ?? '';
  const msg = e?.message ?? '';
  switch (code) {
    case 'DQ001': return fail('project_limit');
    case 'DQ002': return fail('diagram_limit', { hint: e?.hint });
    case 'DQ003': return fail('collaborator_limit');
    case 'DQ004': return fail('default_project');
    case 'DQ005': return fail('invalid');
    case 'DQ006': return fail('invitation_invalid');
    case 'DQ007': return fail('id_taken');
    case 'DQ009': return fail('report_limit');
    case '23514':
      if (msg.includes('report_max_size')) return fail('too_large', { limit: PLANS.free.maxReportBytes });
      return msg.includes('diagram_max_size') ? fail('too_large', { limit: PLANS.free.maxDiagramBytes }) : fail('invalid');
    case '23503': return fail('not_found');
    case '22P02': case '23502': case '22001': return fail('invalid');
    case '42501': return fail('forbidden');
    case 'PGRST116': return fail('not_found');
    case 'PGRST301': case 'PGRST302': return fail('unauthenticated');
  }
  // Connection failures (PostgREST PGRST000-003, fetch errors, timeouts): the database is unreachable.
  if (/^PGRST00\d$/.test(code) || /fetch failed|ECONNREFUSED|ETIMEDOUT|timeout|aborted|network/i.test(msg) || code.startsWith('08') || code === '57P01' || code === '57P03') {
    console.warn('[cloud] database unavailable', code || '(no code)');
    return fail('db_unavailable');
  }
  console.error('[cloud] database error', code);
  return fail('server_error');
}

/** Unwraps a Supabase result, throwing the mapped error. */
export function must<T>(r: { data: T; error: PgError | null }): T {
  if (r.error) throw fromDb(r.error);
  return r.data;
}
