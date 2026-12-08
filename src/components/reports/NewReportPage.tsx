'use client';
import { useEffect, useState } from 'react';
import { Check, FileText, Globe2, Loader2, Lock } from 'lucide-react';
import { cloudApi, reportApi } from '../../cloud/client';
import { TERMS_VERSION } from '../../cloud/config';
import { currentUser, siteSignIn } from '../../cloud/session';
import { PLANS } from '../../modules/plans/entitlements';
import { reportTemplates } from '../../i18n/reports';
import { useLocale } from '../../store/locale';
import { LegalLinks } from '../cloud/common';
import { card } from '../site/Blocks';
import { reportError, useRT } from '../site/useSite';

/**
 * /reports/new: choose a template (or a blank page), a title and who can read it, then the
 * new report opens ready to edit. `?template=<id>` preselects a template.
 */
export function NewReportPage() {
  const t = useRT();
  const locale = useLocale((s) => s.locale);
  const templates = reportTemplates(locale);
  const [state, setState] = useState<'loading' | 'signin' | 'ready' | 'full' | 'down'>('loading');
  const [count, setCount] = useState(0);
  const [tpl, setTpl] = useState('architecture');
  const [title, setTitle] = useState('');
  const [visibility, setVisibility] = useState<'private' | 'public'>('private');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const chosen = templates.find((x) => x.id === tpl) ?? templates[0];

  useEffect(() => {
    const q = new URLSearchParams(location.search).get('template');
    if (q && reportTemplates('en').some((x) => x.id === q)) setTpl(q);
    void currentUser().then(async (u) => {
      if (!u) { setState('signin'); return; }
      try {
        const { reports } = await reportApi.list();
        const mine = reports.filter((r) => r.role === 'owner').length;
        setCount(mine);
        setState(mine >= PLANS.free.maxReports ? 'full' : 'ready');
      } catch {
        setState('down');
      }
    });
  }, []);

  const create = async () => {
    setBusy(true);
    setError(null);
    try {
      await cloudApi.acceptTerms(TERMS_VERSION); // idempotent; creating content needs the current terms
      const id = crypto.randomUUID();
      await reportApi.create({ id, title: title.trim() || chosen.title, visibility, content: chosen.content });
      location.href = `/reports/${id}?edit=1`;
    } catch (e) {
      setError(reportError(t, e));
      setBusy(false);
    }
  };

  return (
    <main data-testid="new-report-page">
      <section className="lp-hero relative overflow-hidden border-b border-slate-100">
        <div className="mx-auto max-w-6xl px-4 pb-8 pt-10 sm:px-6 sm:pt-14">
          <a href="/reports" className="text-[13.5px] text-slate-600 hover:text-slate-900">← {t('nav.reports')}</a>
          <h1 className="mt-2 text-[32px] font-extrabold tracking-tight sm:text-[40px]">{t('nr.title')}</h1>
          <p className="mt-2 max-w-2xl text-[16px] text-slate-600">{t('nr.lead')}</p>
        </div>
      </section>

      <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
        {state === 'loading' && <p className="flex items-center gap-2 text-slate-600" role="status"><Loader2 size={16} className="animate-spin" /> {t('ws.loading')}</p>}
        {state === 'signin' && (
          <div className={`${card} grid max-w-md gap-4 p-6`} data-testid="new-report-signin">
            <p className="text-[15px] text-slate-700">{t('nr.signin')}</p>
            <button className="lp-btn lp-btn-primary justify-center" onClick={() => void siteSignIn('/reports/new')}>{t('ws.google')}</button>
          </div>
        )}
        {state === 'down' && <p className="mb-6 rounded-xl border border-amber-300 bg-amber-50 p-4 text-[14px] text-amber-900" role="alert" data-testid="reports-unavailable">{t('ws.reportsDown')}</p>}
        {state === 'full' && <p className="mb-6 rounded-xl border border-amber-300 bg-amber-50 p-4 text-[14px] text-amber-900" role="alert">{t('err.report_limit', { max: PLANS.free.maxReports })}</p>}

        {(state === 'ready' || state === 'down' || state === 'full') && (
          <form className="grid gap-8 lg:grid-cols-[1fr_340px]" onSubmit={(e) => { e.preventDefault(); void create(); }}>
            <fieldset>
              <legend className="mb-3 text-[20px] font-bold tracking-tight">1. {t('nr.template')}</legend>
              <div className="grid gap-3 sm:grid-cols-2">
                {templates.map((x) => (
                  <label key={x.id} className={`${card} flex cursor-pointer flex-col gap-1.5 p-4 ${tpl === x.id ? '!border-indigo-500 ring-2 ring-indigo-500/20' : 'hover:border-indigo-300'}`}>
                    <span className="flex items-center gap-2">
                      <input type="radio" name="tpl" value={x.id} checked={tpl === x.id} onChange={() => setTpl(x.id)} className="accent-indigo-600" data-testid={`new-report-tpl-${x.id}`} />
                      <FileText size={16} className="text-indigo-500" aria-hidden="true" />
                      <span className="text-[15px] font-semibold">{x.name}</span>
                    </span>
                    <span className="text-[13px] text-slate-600">{x.description}</span>
                    <ol className="mt-1 list-decimal pl-5 text-[12.5px] text-slate-500">
                      {x.content.sections.map((s) => <li key={s.id}>{s.heading}</li>)}
                    </ol>
                  </label>
                ))}
              </div>
            </fieldset>

            <div className="grid content-start gap-5">
              <div className={`${card} grid gap-5 p-5 lg:sticky lg:top-24`}>
                <label className="grid gap-1.5 text-[14px] font-semibold">
                  2. {t('nr.name')}
                  <input className="h-11 rounded-xl border border-slate-300 px-3 text-[15px] font-normal outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20" value={title} maxLength={200} placeholder={chosen.title} onChange={(e) => setTitle(e.target.value)} data-testid="new-report-title" />
                </label>
                <fieldset>
                  <legend className="mb-1.5 text-[14px] font-semibold">3. {t('nr.visibility')}</legend>
                  <div className="grid gap-2">
                    {(['private', 'public'] as const).map((v) => (
                      <label key={v} className={`flex cursor-pointer gap-2.5 rounded-xl border p-3 text-[13px] ${visibility === v ? 'border-indigo-500 bg-indigo-50' : 'border-slate-200'}`}>
                        <input type="radio" name="vis" checked={visibility === v} onChange={() => setVisibility(v)} className="mt-0.5 accent-indigo-600" data-testid={`new-report-vis-${v}`} />
                        <span>
                          <span className="flex items-center gap-1.5 font-semibold">{v === 'public' ? <Globe2 size={14} aria-hidden="true" /> : <Lock size={14} aria-hidden="true" />} {t(`vis.${v}`)}</span>
                          <span className="block text-[12.5px] text-slate-500">{t(v === 'public' ? 'vis.publicHint' : 'vis.privateHint')}</span>
                        </span>
                      </label>
                    ))}
                  </div>
                </fieldset>
                <p className="text-[12px] text-slate-500">{t('nr.limit', { n: count, max: PLANS.free.maxReports })} <LegalLinks text={t('nr.terms')} locale={locale} /></p>
                {error && <p className="text-[13px] text-rose-700" role="alert" data-testid="new-report-error">{error}</p>}
                <button type="submit" className="lp-btn lp-btn-primary justify-center" disabled={busy || state !== 'ready'} data-testid="new-report-create">
                  {busy ? <Loader2 size={16} className="animate-spin" /> : <Check size={16} />} {t('nr.create')}
                </button>
              </div>
            </div>
          </form>
        )}
      </div>
    </main>
  );
}
