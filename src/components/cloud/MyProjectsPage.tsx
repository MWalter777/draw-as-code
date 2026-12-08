'use client';
import { useEffect, useMemo, useState } from 'react';
import { ChevronDown, FileText, FolderOpen, Loader2, Plus, Users } from 'lucide-react';
import { cloudApi, reportApi } from '../../cloud/client';
import { currentUser, siteSignIn } from '../../cloud/session';
import { formatBytes, MAX_PROJECTS } from '../../cloud/limits';
import { PLANS } from '../../modules/plans/entitlements';
import type { CloudProject, Collaborator, ReportMeta, Workspace } from '../../cloud/types';
import { useLocale } from '../../store/locale';
import { reportError, useRT } from '../site/useSite';
import { ByVisibility, card, ReportCard, Section, TemplateGallery, Visibility } from '../site/Blocks';

type Teams = Record<string, Collaborator[] | 'error'>;

/**
 * /projects, "My workspace": everything a signed-in person has. Their projects with every
 * diagram and team, their reports, and what other people shared with them. Each card
 * collapses; Expand all / Collapse all act on every card.
 */
export function MyProjectsPage() {
  const t = useRT();
  const locale = useLocale((s) => s.locale);
  const [state, setState] = useState<'loading' | 'signin' | 'ready' | 'error'>('loading');
  const [ws, setWs] = useState<Workspace | null>(null);
  const [reports, setReports] = useState<ReportMeta[]>([]);
  const [teams, setTeams] = useState<Teams>({});
  const [closed, setClosed] = useState<Set<string>>(new Set());
  const [error, setError] = useState<string | null>(null);
  const [reportsDown, setReportsDown] = useState(false);
  const fmt = useMemo(() => new Intl.DateTimeFormat(locale, { dateStyle: 'medium' }), [locale]);

  useEffect(() => {
    void currentUser().then(async (user) => {
      if (!user) { setState('signin'); return; }
      try {
        const [w, r] = await Promise.all([cloudApi.workspace(), reportApi.list().catch(() => { setReportsDown(true); return { reports: [] as ReportMeta[] }; })]);
        setWs(w);
        setReports(r.reports);
        setState('ready');
        for (const p of w.projects.filter((x) => x.role === 'owner')) {
          cloudApi.collaborators(p.id)
            .then((c) => setTeams((s) => ({ ...s, [p.id]: c.collaborators })))
            .catch(() => setTeams((s) => ({ ...s, [p.id]: 'error' })));
        }
      } catch (e) {
        if ((e as { code?: string }).code === 'unauthenticated') { setState('signin'); return; }
        setError(reportError(t, e));
        setState('error');
      }
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Jump to #reports / #teams once the content is there.
  useEffect(() => {
    if (state !== 'ready' || !location.hash) return;
    document.getElementById(location.hash.slice(1))?.scrollIntoView();
  }, [state]);

  const own = ws?.projects.filter((p) => p.role === 'owner') ?? [];
  const sharedProjects = ws?.projects.filter((p) => p.role !== 'owner') ?? [];
  const ownReports = reports.filter((r) => r.role === 'owner');
  const sharedReports = reports.filter((r) => r.role !== 'owner');
  const keys = [...own.map((p) => `p:${p.id}`), ...sharedProjects.map((p) => `p:${p.id}`)];
  const diagrams = (ws?.projects ?? []).reduce((n, p) => n + p.diagrams.length, 0);
  const people = new Set(Object.values(teams).flatMap((x) => (x === 'error' ? [] : x.map((c) => c.email)))).size;
  const toggle = (k: string) => setClosed((s) => { const n = new Set(s); if (n.has(k)) n.delete(k); else n.add(k); return n; });

  return (
    <main data-testid="my-projects-page">
      <section className="lp-hero relative overflow-hidden border-b border-slate-100">
        <div className="mx-auto max-w-6xl px-4 pb-10 pt-10 sm:px-6 sm:pt-14">
          <p className="mb-2 text-[12.5px] font-semibold uppercase tracking-wider text-indigo-600">draw-as-code</p>
          <h1 className="text-[32px] font-extrabold tracking-tight sm:text-[40px]">{t('ws.title')}</h1>
          <p className="mt-2 max-w-2xl text-[16px] text-slate-600">{t('ws.lead')}</p>
          {state === 'ready' && ws && (
            <dl className="mt-7 grid max-w-3xl grid-cols-2 gap-3 sm:grid-cols-4" data-testid="my-projects-summary">
              {[
                [t('ws.statProjects'), `${own.length}/${MAX_PROJECTS}`],
                [t('ws.statDiagrams'), String(diagrams)],
                [t('ws.statReports'), `${ownReports.length}/${PLANS.free.maxReports}`],
                [t('ws.statPeople'), String(people)],
              ].map(([k, v]) => (
                <div key={k} className={`${card} p-4`}>
                  <dt className="text-[12.5px] text-slate-500">{k}</dt>
                  <dd className="mt-0.5 text-2xl font-bold tabular-nums">{v}</dd>
                </div>
              ))}
            </dl>
          )}
        </div>
      </section>

      <div className="mx-auto grid max-w-6xl gap-12 px-4 py-10 sm:px-6">
        {state === 'loading' && <p className="flex items-center gap-2 text-slate-600" role="status"><Loader2 size={16} className="animate-spin" /> {t('ws.loading')}</p>}
        {state === 'error' && <p className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-rose-800" role="alert">{error}</p>}
        {state === 'signin' && (
          <div className={`${card} grid max-w-md gap-4 p-6`} data-testid="my-projects-signin">
            <p className="text-[15px] text-slate-700">{t('ws.signin')}</p>
            <button className="lp-btn lp-btn-primary justify-center" onClick={() => siteSignIn('/projects').catch(() => setError(t('err.generic')))}>{t('ws.google')}</button>
            {error && <p className="text-[13px] text-rose-700" role="alert">{error}</p>}
          </div>
        )}

        {state === 'ready' && ws && (
          <>
            <Section id="projects" icon={<FolderOpen size={20} />} title={t('ws.projects')} hint={t('ws.projectsHint')}
              actions={(
                <>
                  <button className="lp-btn !h-9" onClick={() => setClosed(new Set())} data-testid="my-projects-expand">{t('ws.expandAll')}</button>
                  <button className="lp-btn !h-9" onClick={() => setClosed(new Set(keys))} data-testid="my-projects-collapse">{t('ws.collapseAll')}</button>
                </>
              )}>
              {own.length === 0 && <p className="text-[14px] text-slate-600">{t('ws.noProjects')}</p>}
              <ByVisibility items={own} testId="projects" render={(p) => <ProjectCard key={p.id} p={p} open={!closed.has(`p:${p.id}`)} onToggle={() => toggle(`p:${p.id}`)} team={teams[p.id]} fmt={fmt} />} />
            </Section>

            <Section id="reports" icon={<FileText size={20} />} title={t('ws.reports')} hint={t('ws.reportsHint', { max: PLANS.free.maxReportCollaborators })}
              actions={(reportsDown || ownReports.length >= PLANS.free.maxReports)
                ? <span className="lp-btn lp-btn-primary !h-9 opacity-50" aria-disabled="true"><Plus size={15} /> {t('ws.newReport')}</span>
                : <a className="lp-btn lp-btn-primary !h-9" href="/reports/new" data-testid="new-report"><Plus size={15} /> {t('ws.newReport')}</a>}>
              {reportsDown && <p className="rounded-xl border border-amber-300 bg-amber-50 p-4 text-[14px] text-amber-900" role="alert" data-testid="reports-unavailable">{t('ws.reportsDown')}</p>}
              {!reportsDown && ownReports.length === 0 && <p className="text-[14px] text-slate-600">{t('ws.noReports')}</p>}
              <ByVisibility items={ownReports} grid testId="reports" render={(r) => <ReportCard key={r.id} r={r} fmt={fmt} />} />
              <TemplateGallery disabled={reportsDown || ownReports.length >= PLANS.free.maxReports} />
            </Section>

            <Section id="teams" icon={<Users size={20} />} title={t('ws.teams')} hint={t('ws.teamsHint')}>
              {sharedProjects.length + sharedReports.length === 0 && <p className="text-[14px] text-slate-600">{t('ws.noTeams')}</p>}
              <ByVisibility items={sharedProjects} testId="shared-projects" render={(p) => <ProjectCard key={p.id} p={p} open={!closed.has(`p:${p.id}`)} onToggle={() => toggle(`p:${p.id}`)} fmt={fmt} />} />
              <ByVisibility items={sharedReports} grid testId="shared-reports" render={(r) => <ReportCard key={r.id} r={r} fmt={fmt} />} />
            </Section>
          </>
        )}
      </div>
    </main>
  );
}

function ProjectCard({ p, open, onToggle, team, fmt }: { p: CloudProject; open: boolean; onToggle: () => void; team?: Collaborator[] | 'error'; fmt: Intl.DateTimeFormat }) {
  const t = useRT();
  const bytes = p.diagrams.reduce((n, d) => n + d.sizeBytes, 0);
  const body = `mp-body-${p.id}`;
  return (
    <article className={card} data-testid="my-project" data-open={open}>
      <h3>
        <button className="flex w-full flex-wrap items-center gap-x-3 gap-y-1.5 rounded-2xl px-5 py-4 text-left hover:bg-slate-50/80" onClick={onToggle} aria-expanded={open} aria-controls={body} data-testid="my-project-toggle">
          <span className="min-w-0 flex-1 truncate text-[16px] font-semibold">{p.name}</span>
          <Visibility v={p.visibility} />
          <span className="text-[13px] text-slate-500">{t(`role.${p.role}`)} · {p.diagrams.length}/{p.diagramLimit} · {formatBytes(bytes)}</span>
          <ChevronDown size={18} className={`text-slate-400 transition ${open ? 'rotate-180' : ''}`} aria-hidden="true" />
        </button>
      </h3>
      {open && (
        <div id={body} className="grid gap-5 border-t border-slate-100 px-5 py-4 md:grid-cols-[1fr_280px]">
          <div>
            <h4 className="mb-2 text-[12.5px] font-semibold uppercase tracking-wider text-slate-500">{t('ws.diagramsIn')}</h4>
            {p.diagrams.length === 0 ? <p className="text-[14px] text-slate-600">{t('ws.noDiagrams')}</p> : (
              <ul className="grid gap-1.5">
                {p.diagrams.map((d) => (
                  <li key={d.id} className="flex flex-wrap items-center gap-3 rounded-xl border border-slate-100 px-3 py-2 text-[14px]" data-testid="my-project-diagram">
                    <span className="min-w-0 flex-1 truncate font-medium">{d.name}</span>
                    <span className="text-[12.5px] text-slate-500">{formatBytes(d.sizeBytes)} · {t('ws.updated', { date: fmt.format(new Date(d.updatedAt)) })}</span>
                    <a className="lp-btn !h-8 !px-3 text-[13px]" href={`/app?d=${d.id}`} aria-label={`${t('ws.openDiagram')}: ${d.name}`}>{t('ws.openDiagram')}</a>
                  </li>
                ))}
              </ul>
            )}
            <a className="mt-3 inline-block text-[13.5px] font-medium text-indigo-700 underline underline-offset-2" href={`/app?project=${p.id}`}>{t('ws.openProject')}</a>
          </div>
          {p.role === 'owner' && (
            <div>
              <h4 className="mb-2 text-[12.5px] font-semibold uppercase tracking-wider text-slate-500">{t('ws.team')}</h4>
              {team === undefined ? <p className="text-[13.5px] text-slate-500"><Loader2 size={14} className="inline animate-spin" aria-hidden="true" /></p>
                : team === 'error' ? <p className="text-[13.5px] text-rose-700">{t('err.generic')}</p>
                : team.length === 0 ? <p className="text-[13.5px] text-slate-600">{t('ws.onlyYou')}</p>
                : (
                  <ul className="grid gap-1.5" data-testid="my-project-team">
                    {team.map((c) => (
                      <li key={c.userId ?? c.invitationId} className="flex items-center gap-2 text-[13.5px]">
                        <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-slate-100 text-[12px] font-semibold text-slate-600" aria-hidden="true">{c.email.slice(0, 1).toUpperCase()}</span>
                        <span className="min-w-0 flex-1 truncate">{c.email}</span>
                        <span className="text-[12px] text-slate-500">{t(`role.${c.role}`)}{c.kind === 'invitation' ? ` · ${t('sh.pending')}` : ''}</span>
                      </li>
                    ))}
                  </ul>
                )}
            </div>
          )}
        </div>
      )}
    </article>
  );
}

