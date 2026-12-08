'use client';
import { FileText, Globe2, LayoutTemplate, Lock } from 'lucide-react';
import { formatBytes } from '../../cloud/limits';
import type { ReportMeta } from '../../cloud/types';
import { reportTemplates } from '../../i18n/reports';
import { useLocale } from '../../store/locale';
import { useRT } from './useSite';

/** Building blocks shared by the workspace and report pages (same look as the website). */
export const card = 'rounded-2xl border border-slate-200 bg-white shadow-sm shadow-slate-900/[0.03]';

export function Section({ id, icon, title, hint, actions, children }: { id: string; icon: React.ReactNode; title: string; hint: string; actions?: React.ReactNode; children: React.ReactNode }) {
  return (
    <section id={id} aria-labelledby={`${id}-h`} className="grid scroll-mt-24 gap-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 id={`${id}-h`} className="flex items-center gap-2 text-[22px] font-bold tracking-tight"><span className="text-indigo-600" aria-hidden="true">{icon}</span>{title}</h2>
          <p className="mt-1 text-[14px] text-slate-600">{hint}</p>
        </div>
        {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
      </div>
      {children}
    </section>
  );
}

export /** Public items first, then private ones, each under its own heading. */
function ByVisibility<T extends { id: string; visibility: 'public' | 'private' }>({ items, render, grid, testId }: { items: T[]; render: (x: T) => React.ReactNode; grid?: boolean; testId: string }) {
  const t = useRT();
  if (!items.length) return null;
  return (
    <>
      {(['public', 'private'] as const).map((v) => {
        const list = items.filter((x) => x.visibility === v);
        if (!list.length) return null;
        return (
          <div key={v} className="grid gap-2" data-testid={`${testId}-${v}`}>
            <h3 className="flex items-center gap-1.5 text-[13px] font-semibold uppercase tracking-wider text-slate-500">
              {v === 'public' ? <Globe2 size={14} aria-hidden="true" /> : <Lock size={14} aria-hidden="true" />} {t(`vis.${v}`)} ({list.length})
              <span className="font-normal normal-case tracking-normal text-slate-400">· {t(v === 'public' ? 'vis.publicHint' : 'vis.privateHint')}</span>
            </h3>
            <div className={grid ? 'grid gap-3 sm:grid-cols-2' : 'grid gap-3'}>{list.map(render)}</div>
          </div>
        );
      })}
    </>
  );
}

export function Visibility({ v }: { v: 'public' | 'private' }) {
  const t = useRT();
  return v === 'public'
    ? <span className="inline-flex items-center gap-1 rounded-full bg-sky-50 px-2 py-0.5 text-[12px] font-medium text-sky-800"><Globe2 size={12} aria-hidden="true" /> {t('vis.public')}</span>
    : <span className="inline-flex items-center gap-1 rounded-full bg-violet-50 px-2 py-0.5 text-[12px] font-medium text-violet-800"><Lock size={12} aria-hidden="true" /> {t('vis.private')}</span>;
}

export function ReportCard({ r, fmt }: { r: ReportMeta; fmt: Intl.DateTimeFormat }) {
  const t = useRT();
  return (
    <a href={`/reports/${r.id}`} className={`${card} group flex flex-col gap-2 p-5 hover:border-indigo-300`} data-testid="my-report">
      <span className="flex items-center gap-2">
        <FileText size={18} className="shrink-0 text-indigo-500" aria-hidden="true" />
        <span className="min-w-0 flex-1 truncate text-[16px] font-semibold group-hover:text-indigo-700">{r.title}</span>
        <Visibility v={r.visibility} />
      </span>
      <span className="text-[13px] text-slate-500">
        {r.role !== 'owner' && r.ownerEmail ? `${t('ws.sharedBy', { email: r.ownerEmail })} · ${t(`role.${r.role}`)} · ` : ''}
        {t('ws.updated', { date: fmt.format(new Date(r.updatedAt)) })} · {formatBytes(r.sizeBytes)}
      </span>
    </a>
  );
}

/** The report templates as cards; each opens the "New report" page with that template chosen. */
export function TemplateGallery({ disabled }: { disabled?: boolean }) {
  const t = useRT();
  const locale = useLocale((s) => s.locale);
  return (
    <div data-testid="report-templates">
      <h3 className="mb-2 flex items-center gap-1.5 text-[13px] font-semibold uppercase tracking-wider text-slate-500"><LayoutTemplate size={15} aria-hidden="true" /> {t('ws.templates')}</h3>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {reportTemplates(locale).map((tpl) => {
          const body = (
            <>
              <span className="flex items-center gap-2 text-[15px] font-semibold"><FileText size={16} className="text-indigo-500" aria-hidden="true" /> {tpl.name}</span>
              <span className="text-[13px] text-slate-600">{tpl.description}</span>
              <span className="mt-1 text-[12px] text-slate-400">{tpl.content.sections.map((x) => x.heading).join(' · ')}</span>
            </>
          );
          return disabled
            ? <div key={tpl.id} className={`${card} flex flex-col gap-1.5 p-4 opacity-50`} aria-disabled="true">{body}</div>
            : <a key={tpl.id} href={`/reports/new?template=${tpl.id}`} className={`${card} flex flex-col gap-1.5 p-4 hover:border-indigo-300`} data-testid={`report-template-${tpl.id}`}>{body}</a>;
        })}
      </div>
    </div>
  );
}
