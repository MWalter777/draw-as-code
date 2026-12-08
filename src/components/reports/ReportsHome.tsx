'use client';
import { useEffect, useMemo, useState } from 'react';
import { FileText, Loader2, Plus, Users } from 'lucide-react';
import { reportApi } from '../../cloud/client';
import { currentUser, siteSignIn } from '../../cloud/session';
import { PLANS } from '../../modules/plans/entitlements';
import type { ReportMeta } from '../../cloud/types';
import { useLocale } from '../../store/locale';
import { ByVisibility, card, ReportCard, Section, TemplateGallery } from '../site/Blocks';
import { useRT } from '../site/useSite';

/** /reports: the signed-in person's reports (public and private), the ones shared with them, and the templates. */
export function ReportsHome() {
  const t = useRT();
  const locale = useLocale((s) => s.locale);
  const [state, setState] = useState<'loading' | 'signin' | 'ready' | 'down'>('loading');
  const [reports, setReports] = useState<ReportMeta[]>([]);
  const fmt = useMemo(() => new Intl.DateTimeFormat(locale, { dateStyle: 'medium' }), [locale]);

  useEffect(() => {
    void currentUser().then(async (u) => {
      if (!u) { setState('signin'); return; }
      try { setReports((await reportApi.list()).reports); setState('ready'); } catch { setState('down'); }
    });
  }, []);

  const own = reports.filter((r) => r.role === 'owner');
  const shared = reports.filter((r) => r.role !== 'owner');
  const full = own.length >= PLANS.free.maxReports;

  return (
    <main data-testid="reports-home">
      <section className="lp-hero relative overflow-hidden border-b border-slate-100">
        <div className="mx-auto flex max-w-6xl flex-wrap items-end justify-between gap-4 px-4 pb-10 pt-10 sm:px-6 sm:pt-14">
          <div>
            <h1 className="text-[32px] font-extrabold tracking-tight sm:text-[40px]">{t('ws.reports')}</h1>
            <p className="mt-2 max-w-2xl text-[16px] text-slate-600">{t('ws.reportsHint', { max: PLANS.free.maxReportCollaborators })}</p>
          </div>
          {state === 'ready' && (full
            ? <span className="lp-btn lp-btn-primary opacity-50" aria-disabled="true"><Plus size={16} /> {t('ws.newReport')}</span>
            : <a className="lp-btn lp-btn-primary" href="/reports/new" data-testid="new-report"><Plus size={16} /> {t('ws.newReport')}</a>)}
        </div>
      </section>

      <div className="mx-auto grid max-w-6xl gap-12 px-4 py-10 sm:px-6">
        {state === 'loading' && <p className="flex items-center gap-2 text-slate-600" role="status"><Loader2 size={16} className="animate-spin" /> {t('ws.loading')}</p>}
        {state === 'signin' && (
          <div className={`${card} grid max-w-md gap-4 p-6`}>
            <p className="text-[15px] text-slate-700">{t('nr.signin')}</p>
            <button className="lp-btn lp-btn-primary justify-center" onClick={() => void siteSignIn('/reports')}>{t('ws.google')}</button>
          </div>
        )}
        {state === 'down' && <p className="rounded-xl border border-amber-300 bg-amber-50 p-4 text-[14px] text-amber-900" role="alert" data-testid="reports-unavailable">{t('ws.reportsDown')}</p>}
        {state === 'ready' && (
          <>
            <Section id="mine" icon={<FileText size={20} />} title={t('rp.mine')} hint={t('nr.limit', { n: own.length, max: PLANS.free.maxReports })}>
              {own.length === 0 && <p className="text-[14px] text-slate-600">{t('ws.noReports')}</p>}
              <ByVisibility items={own} grid testId="reports" render={(r) => <ReportCard key={r.id} r={r} fmt={fmt} />} />
            </Section>
            {shared.length > 0 && (
              <Section id="shared" icon={<Users size={20} />} title={t('ws.teams')} hint={t('ws.teamsHint')}>
                <ByVisibility items={shared} grid testId="shared-reports" render={(r) => <ReportCard key={r.id} r={r} fmt={fmt} />} />
              </Section>
            )}
          </>
        )}
        {state !== 'loading' && <TemplateGallery disabled={state !== 'ready' || full} />}
      </div>
    </main>
  );
}
