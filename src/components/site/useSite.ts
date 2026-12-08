'use client';
import { useLocale } from '../../store/locale';
import { reportText, type ReportKey } from '../../i18n/reports';
import { PLANS } from '../../modules/plans/entitlements';
import type { CloudError } from '../../cloud/client';

/** Translator for the workspace and report pages (follows the visitor's saved language). */
export function useRT() {
  const l = useLocale((s) => s.locale);
  return (k: ReportKey, v?: Record<string, string | number>) => reportText(l, k, v);
}

/** Message for an API error on a report page. */
export function reportError(t: ReturnType<typeof useRT>, e: unknown): string {
  const code = (e as CloudError)?.code ?? 'generic';
  const vars = { max: code === 'report_limit' ? PLANS.free.maxReports : PLANS.free.maxReportCollaborators };
  const known = ['report_limit', 'too_large', 'collaborator_limit', 'forbidden', 'not_found', 'invalid', 'terms_required', 'network'];
  if (code === 'invalid' && (e as CloudError)?.body?.reason === 'already_invited') return t('sh.already');
  return known.includes(code) ? t(`err.${code}` as ReportKey, vars) : t('err.generic');
}
