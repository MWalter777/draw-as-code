'use client';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowDown, ArrowLeft, ArrowUp, Check, Eye, FileText, Globe2, ImagePlus, Loader2, Lock, LogOut, Pencil, Plus, Printer, RefreshCw, Share2, Trash2, X,
} from 'lucide-react';
import { cloudApi, reportApi, type CloudError } from '../../cloud/client';
import { currentUser, siteSignIn } from '../../cloud/session';
import { formatBytes } from '../../cloud/limits';
import { PLANS } from '../../modules/plans/entitlements';
import { REPORT_LIMITS } from '../../modules/reports/content';
import type { CloudReport, ReportContent, ReportSection } from '../../cloud/types';
import { useLocale } from '../../store/locale';
import { Modal } from '../cloud/common';
import { reportError, useRT } from '../site/useSite';
import { ReportDiagram, RichText } from './ReportBody';
import { ShareReportDialog } from './ShareReportDialog';
import { DiagramPicker } from './DiagramPicker';

type Load = 'loading' | 'ready' | 'signin' | 'missing';
type Save = 'saved' | 'dirty' | 'saving' | 'conflict' | 'error';

const SAVE_DELAY = 1200;
const newSectionId = () => `s${Math.random().toString(36).slice(2, 9)}`;
const emptySection = (): ReportSection => ({ id: newSectionId(), heading: '', description: '', body: '', diagram: null, diagramSourceId: null });

/**
 * A report: a document page with a title, sections (subtitle, description, text and a
 * diagram) and a footer. Owners and editors edit it in place and it saves itself; viewers
 * and readers of public reports see the finished page. Printing gives a clean PDF.
 */
export function ReportPage({ id }: { id: string }) {
  const t = useRT();
  const locale = useLocale((s) => s.locale);
  const [load, setLoad] = useState<Load>('loading');
  const [report, setReport] = useState<CloudReport | null>(null);
  const [title, setTitle] = useState('');
  const [content, setContent] = useState<ReportContent>({ subtitle: '', sections: [], footer: '' });
  const [save, setSave] = useState<Save>('saved');
  const [saveError, setSaveError] = useState<string | null>(null);
  const [editing, setEditing] = useState(false);
  const [dialog, setDialog] = useState<null | 'share' | 'delete' | 'leave' | { pick: string }>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const version = useRef(0);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const inFlight = useRef(false);
  // The content as last edited. Only edits and loading replace it, so after a save
  // `latest.current === snap` means nothing changed while the save was running.
  const latest = useRef({ title, content });
  const fmt = useMemo(() => new Intl.DateTimeFormat(locale, { dateStyle: 'long' }), [locale]);

  useEffect(() => {
    void (async () => {
      try {
        const { report: r } = await reportApi.get(id);
        setReport(r);
        setTitle(r.title);
        setContent(r.content);
        latest.current = { title: r.title, content: r.content };
        version.current = r.version;
        setLoad('ready');
        const canEdit = r.role === 'owner' || r.role === 'editor';
        if (canEdit && new URLSearchParams(location.search).get('edit') === '1') {
          setEditing(true);
          history.replaceState(null, '', location.pathname);
        }
      } catch (e) {
        const code = (e as CloudError).code;
        if (code === 'unauthenticated') setLoad((await currentUser()) ? 'missing' : 'signin');
        else setLoad('missing');
      }
    })();
  }, [id]);

  const canEdit = report?.role === 'owner' || report?.role === 'editor';

  const flush = useCallback(async () => {
    if (inFlight.current) return;
    inFlight.current = true;
    const snap = latest.current;
    setSave('saving');
    try {
      const r = await reportApi.save(id, { baseVersion: version.current, mutationId: crypto.randomUUID(), title: snap.title.trim() || t('rp.titlePh'), content: snap.content });
      version.current = r.version;
      setReport((x) => (x ? { ...x, version: r.version, updatedAt: r.updatedAt, sizeBytes: r.sizeBytes } : x));
      setSaveError(null);
      // Changes made while this save was running are saved next.
      setSave(latest.current === snap ? 'saved' : 'dirty');
      if (latest.current !== snap) timer.current = setTimeout(() => void flush(), 300);
    } catch (e) {
      const code = (e as CloudError).code;
      if (code === 'conflict') setSave('conflict');
      else { setSave('error'); setSaveError(reportError(t, e)); }
    } finally {
      inFlight.current = false;
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  /** Every edit goes through here: it updates the page and schedules a save. */
  const change = (next: { title?: string; content?: ReportContent }) => {
    if (!canEdit || save === 'conflict') return;
    if (next.title !== undefined) setTitle(next.title);
    if (next.content) setContent(next.content);
    latest.current = { title: next.title ?? latest.current.title, content: next.content ?? latest.current.content };
    setSave('dirty');
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => void flush(), SAVE_DELAY);
  };
  const setSection = (sid: string, patch: Partial<ReportSection>) =>
    change({ content: { ...latest.current.content, sections: latest.current.content.sections.map((s) => (s.id === sid ? { ...s, ...patch } : s)) } });
  const moveSection = (i: number, d: -1 | 1) => {
    const list = [...latest.current.content.sections];
    const j = i + d;
    if (j < 0 || j >= list.length) return;
    [list[i], list[j]] = [list[j], list[i]];
    change({ content: { ...latest.current.content, sections: list } });
  };
  const addSection = (at: number) => {
    if (latest.current.content.sections.length >= REPORT_LIMITS.sections) return;
    const list = [...latest.current.content.sections];
    list.splice(at, 0, emptySection());
    change({ content: { ...latest.current.content, sections: list } });
  };
  const removeSection = (sid: string) => change({ content: { ...latest.current.content, sections: latest.current.content.sections.filter((s) => s.id !== sid) } });

  // Leaving with unsaved changes asks first; "Done" saves right away.
  useEffect(() => {
    const warn = (e: BeforeUnloadEvent) => { if (save === 'dirty' || save === 'saving') e.preventDefault(); };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [save]);
  const finishEditing = () => {
    if (timer.current) clearTimeout(timer.current);
    if (save === 'dirty') void flush();
    setEditing(false);
  };

  const refreshDiagram = async (s: ReportSection) => {
    if (!s.diagramSourceId) return;
    try {
      const { diagram } = await cloudApi.getDiagram(s.diagramSourceId);
      setSection(s.id, { diagram: diagram.content });
      setNotice(t('rp.refreshed'));
    } catch (e) {
      setNotice(reportError(t, e));
    }
  };

  if (load === 'loading') return <Centered><Loader2 className="animate-spin" size={18} aria-hidden="true" /> <span role="status">{t('rp.loading')}</span></Centered>;
  if (load === 'signin') {
    return (
      <Centered>
        <div className="grid max-w-md gap-4 rounded-2xl border border-slate-200 bg-white p-6 text-left" data-testid="report-signin">
          <p className="flex items-center gap-2 text-[15px] text-slate-700"><Lock size={16} aria-hidden="true" /> {t('rp.signinToSee')}</p>
          <button className="lp-btn lp-btn-primary justify-center" onClick={() => void siteSignIn(`/reports/${id}`)}>{t('ws.google')}</button>
        </div>
      </Centered>
    );
  }
  if (load === 'missing' || !report) {
    return <Centered><div className="grid gap-4 text-center" data-testid="report-missing"><p className="text-[16px] text-slate-700">{t('rp.notFound')}</p><a className="lp-btn mx-auto" href="/projects">{t('rp.back')}</a></div></Centered>;
  }

  const isOwner = report.role === 'owner';
  const isMember = report.role === 'editor' || report.role === 'viewer';
  const status = save === 'saving' ? t('rp.saving') : save === 'dirty' ? t('rp.unsaved') : save === 'saved' ? t('rp.saved') : '';

  return (
    <main className="bg-slate-50/70 pb-16 print:bg-white print:pb-0" data-testid="report-page" data-role={report.role}>
      {/* Toolbar */}
      <div className="sticky top-16 z-20 border-b border-slate-200 bg-white/90 backdrop-blur-md print:hidden">
        <div className="mx-auto flex max-w-4xl flex-wrap items-center gap-2 px-4 py-2.5 sm:px-6">
          <a href="/reports" className="flex items-center gap-1.5 text-[13.5px] text-slate-600 hover:text-slate-900"><ArrowLeft size={15} aria-hidden="true" /> {t('nav.reports')}</a>
          <span className="mx-1 h-4 w-px bg-slate-200" aria-hidden="true" />
          <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[12px] font-medium ${report.visibility === 'public' ? 'bg-sky-50 text-sky-800' : 'bg-violet-50 text-violet-800'}`}>
            {report.visibility === 'public' ? <Globe2 size={12} aria-hidden="true" /> : <Lock size={12} aria-hidden="true" />} {t(`vis.${report.visibility}`)}
          </span>
          <span className="text-[12.5px] text-slate-500">{t(`role.${report.role}`)}</span>
          {canEdit && <span className="text-[12.5px] text-slate-500" role="status" aria-live="polite" data-testid="report-save-state" data-state={save}>{status}</span>}
          <span className="ml-auto flex flex-wrap items-center gap-1.5">
            {canEdit && (editing
              ? <button className="lp-btn lp-btn-primary !h-9" onClick={finishEditing} data-testid="report-done"><Check size={15} /> {t('rp.done')}</button>
              : <button className="lp-btn lp-btn-primary !h-9" onClick={() => setEditing(true)} disabled={save === 'conflict'} data-testid="report-edit"><Pencil size={15} /> {t('rp.edit')}</button>)}
            {isOwner && <button className="lp-btn !h-9" onClick={() => setDialog('share')} data-testid="report-share"><Share2 size={15} /> <span className="hidden sm:inline">{t('rp.share')}</span></button>}
            <button className="lp-btn !h-9" onClick={() => { finishEditing(); setTimeout(() => window.print(), 50); }} aria-label={t('rp.print')} title={t('rp.print')}><Printer size={15} /></button>
            {isOwner && <button className="lp-btn !h-9 hover:!text-rose-700" onClick={() => setDialog('delete')} aria-label={t('rp.delete')} title={t('rp.delete')} data-testid="report-delete"><Trash2 size={15} /></button>}
            {isMember && <button className="lp-btn !h-9" onClick={() => setDialog('leave')} aria-label={t('rp.leave')} title={t('rp.leave')}><LogOut size={15} /></button>}
          </span>
        </div>
      </div>

      <div className="mx-auto max-w-4xl px-4 pt-6 sm:px-6 print:max-w-none print:p-0">
        {save === 'conflict' && (
          <div className="mb-4 flex flex-wrap items-center gap-3 rounded-xl border border-amber-300 bg-amber-50 p-3 text-[14px] text-amber-900 print:hidden" role="alert" data-testid="report-conflict">
            {t('rp.conflict')} <button className="lp-btn !h-8" onClick={() => location.reload()}>{t('rp.reload')}</button>
          </div>
        )}
        {save === 'error' && saveError && <div className="mb-4 rounded-xl border border-rose-200 bg-rose-50 p-3 text-[14px] text-rose-800 print:hidden" role="alert">{saveError} <button className="ml-2 underline" onClick={() => void flush()}>{t('rp.retry')}</button></div>}
        {!canEdit && <p className="mb-4 flex items-center gap-2 text-[13.5px] text-slate-600 print:hidden"><Eye size={15} aria-hidden="true" /> {report.role === 'reader' ? t('rp.publicNotice') : t('rp.viewOnly')}</p>}
        {notice && <p className="mb-4 flex items-center gap-2 rounded-xl border border-sky-200 bg-sky-50 p-3 text-[13.5px] text-sky-900 print:hidden" role="status">{notice} <button className="ml-auto" onClick={() => setNotice(null)} aria-label="×"><X size={14} /></button></p>}

        <article className="rp-paper rounded-2xl border border-slate-200 bg-white px-6 py-10 shadow-sm sm:px-12 sm:py-14 print:rounded-none print:border-0 print:p-0 print:shadow-none" data-testid="report-document">
          {/* Title */}
          {editing ? (
            <div className="grid gap-2">
              <input className="rp-input text-[32px] font-extrabold tracking-tight sm:text-[38px]" value={title} maxLength={REPORT_LIMITS.title} placeholder={t('rp.titlePh')} aria-label={t('rp.titlePh')} onChange={(e) => change({ title: e.target.value })} data-testid="report-title-input" />
              <input className="rp-input text-[17px] text-slate-600" value={content.subtitle} maxLength={REPORT_LIMITS.subtitle} placeholder={t('rp.subtitlePh')} aria-label={t('rp.subtitlePh')} onChange={(e) => change({ content: { ...latest.current.content, subtitle: e.target.value } })} />
            </div>
          ) : (
            <header>
              <h1 className="text-[32px] font-extrabold leading-tight tracking-tight sm:text-[38px]" data-testid="report-title">{title}</h1>
              {content.subtitle && <p className="mt-2 text-[17px] text-slate-600">{content.subtitle}</p>}
            </header>
          )}
          <p className="mt-3 text-[13px] text-slate-500">{fmt.format(new Date(report.updatedAt))}{canEdit && <span className="print:hidden"> · {t('rp.size', { size: formatBytes(report.sizeBytes), max: formatBytes(PLANS.free.maxReportBytes) })}</span>}</p>

          {/* Sections */}
          {editing && <AddHere label={t('rp.addSection')} onClick={() => addSection(0)} disabled={content.sections.length >= REPORT_LIMITS.sections} />}
          {content.sections.map((s, i) => (
            <section key={s.id} className={`mt-10 ${editing ? 'rounded-2xl border border-dashed border-slate-300 p-4 sm:p-5' : ''}`} data-testid="report-section">
              {editing ? (
                <div className="grid gap-2">
                  <div className="flex items-center gap-1">
                    <input className="rp-input min-w-0 flex-1 text-[22px] font-bold" value={s.heading} maxLength={REPORT_LIMITS.heading} placeholder={t('rp.headingPh')} aria-label={t('rp.headingPh')} onChange={(e) => setSection(s.id, { heading: e.target.value })} data-testid="report-heading-input" />
                    <IconBtn label={t('rp.moveUp')} onClick={() => moveSection(i, -1)} disabled={i === 0}><ArrowUp size={15} /></IconBtn>
                    <IconBtn label={t('rp.moveDown')} onClick={() => moveSection(i, 1)} disabled={i === content.sections.length - 1}><ArrowDown size={15} /></IconBtn>
                    <IconBtn label={t('rp.removeSection')} onClick={() => removeSection(s.id)} danger testId="report-remove-section"><Trash2 size={15} /></IconBtn>
                  </div>
                  <input className="rp-input text-[15px] italic text-slate-600" value={s.description} maxLength={REPORT_LIMITS.description} placeholder={t('rp.descriptionPh')} aria-label={t('rp.descriptionPh')} onChange={(e) => setSection(s.id, { description: e.target.value })} />
                  <textarea className="rp-input min-h-[120px] resize-y text-[15.5px] leading-relaxed [field-sizing:content]" value={s.body} maxLength={REPORT_LIMITS.body} placeholder={t('rp.bodyPh')} aria-label={s.heading || t('rp.headingPh')} onChange={(e) => setSection(s.id, { body: e.target.value })} data-testid="report-body-input" />
                  {s.diagram && <ReportDiagram diagram={s.diagram} sectionId={s.id} />}
                  <div className="flex flex-wrap gap-2">
                    <button className="lp-btn !h-8 text-[13px]" onClick={() => setDialog({ pick: s.id })} data-testid="report-add-diagram"><ImagePlus size={14} /> {s.diagram ? t('rp.changeDiagram') : t('rp.addDiagram')}</button>
                    {s.diagram && s.diagramSourceId && <button className="lp-btn !h-8 text-[13px]" onClick={() => void refreshDiagram(s)}><RefreshCw size={14} /> {t('rp.refreshDiagram')}</button>}
                    {s.diagram && <button className="lp-btn !h-8 text-[13px] hover:!text-rose-700" onClick={() => setSection(s.id, { diagram: null, diagramSourceId: null })}><X size={14} /> {t('rp.removeDiagram')}</button>}
                  </div>
                </div>
              ) : (
                <>
                  {s.heading && <h2 className="text-[23px] font-bold tracking-tight">{s.heading}</h2>}
                  {s.description && <p className="mt-1 text-[15px] italic text-slate-500">{s.description}</p>}
                  {s.body.trim() && <div className="mt-3"><RichText text={s.body} /></div>}
                  {s.diagram && <ReportDiagram diagram={s.diagram} sectionId={s.id} />}
                  {!s.heading && !s.description && !s.body.trim() && !s.diagram && canEdit && <p className="text-[14px] text-slate-400 print:hidden">{t('rp.emptySection')}</p>}
                </>
              )}
              {editing && <AddHere label={t('rp.addBelow')} onClick={() => addSection(i + 1)} disabled={content.sections.length >= REPORT_LIMITS.sections} />}
            </section>
          ))}

          {/* Footer */}
          {editing ? (
            <textarea className="rp-input mt-12 min-h-[60px] resize-y border-t text-[13.5px] text-slate-600 [field-sizing:content]" value={content.footer} maxLength={REPORT_LIMITS.footer} placeholder={t('rp.footerPh')} aria-label={t('rp.footerPh')} onChange={(e) => change({ content: { ...latest.current.content, footer: e.target.value } })} />
          ) : content.footer.trim() ? (
            <footer className="mt-14 border-t border-slate-200 pt-4 text-[13.5px] text-slate-500"><RichText text={content.footer} /></footer>
          ) : null}
        </article>
        <p className="mt-4 flex items-center justify-center gap-1.5 text-[12.5px] text-slate-400 print:mt-6"><FileText size={13} aria-hidden="true" /> draw-as-code</p>
      </div>

      {dialog === 'share' && <ShareReportDialog report={report} onClose={() => setDialog(null)} onVisibility={(v) => setReport({ ...report, visibility: v })} />}
      {dialog && typeof dialog === 'object' && (
        <DiagramPicker onClose={() => setDialog(null)} onPick={(diagram, sourceId) => { setSection(dialog.pick, { diagram, diagramSourceId: sourceId }); setDialog(null); }} />
      )}
      {(dialog === 'delete' || dialog === 'leave') && (
        <Confirm
          title={dialog === 'delete' ? t('rp.delete') : t('rp.leave')}
          text={t(dialog === 'delete' ? 'rp.deleteConfirm' : 'rp.leaveConfirm', { title: report.title })}
          action={t(dialog === 'delete' ? 'rp.confirmDelete' : 'rp.confirmLeave')}
          onClose={() => setDialog(null)}
          onConfirm={async () => {
            if (dialog === 'delete') await reportApi.remove(id); else await reportApi.leave(id);
            location.href = '/reports';
          }}
        />
      )}
    </main>
  );
}

function Centered({ children }: { children: React.ReactNode }) {
  return <main className="grid min-h-[50vh] place-items-center px-4 py-16 text-slate-600"><div className="flex items-center gap-2">{children}</div></main>;
}

function IconBtn({ label, onClick, disabled, danger, children, testId }: { label: string; onClick: () => void; disabled?: boolean; danger?: boolean; children: React.ReactNode; testId?: string }) {
  return (
    <button type="button" className={`grid h-8 w-8 shrink-0 place-items-center rounded-lg text-slate-500 hover:bg-slate-100 disabled:opacity-30 ${danger ? 'hover:text-rose-700' : 'hover:text-slate-900'}`} onClick={onClick} disabled={disabled} aria-label={label} title={label} data-testid={testId}>
      {children}
    </button>
  );
}

function AddHere({ label, onClick, disabled }: { label: string; onClick: () => void; disabled?: boolean }) {
  return (
    <div className="mt-4 flex justify-center">
      <button type="button" className="inline-flex items-center gap-1.5 rounded-full border border-dashed border-indigo-300 px-3 py-1 text-[12.5px] font-medium text-indigo-700 hover:bg-indigo-50 disabled:opacity-40" onClick={onClick} disabled={disabled} data-testid="report-add-section">
        <Plus size={13} aria-hidden="true" /> {label}
      </button>
    </div>
  );
}

function Confirm({ title, text, action, onClose, onConfirm }: { title: string; text: string; action: string; onClose: () => void; onConfirm: () => Promise<void> }) {
  const t = useRT();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  return (
    <Modal title={title} onClose={onClose} width={440} testId="report-confirm" icon={<Trash2 size={18} className="text-rose-600" />}>
      <p className="mb-4 text-[14px] leading-relaxed">{text}</p>
      {error && <p className="mb-3 text-[13px] text-rose-600" role="alert">{error}</p>}
      <div className="flex justify-end gap-2">
        <button className="dac-btn h-10" onClick={onClose}>{t('rp.cancel')}</button>
        <button className="dac-btn h-10 !border-rose-500 !bg-rose-600 !text-white" disabled={busy} data-testid="report-confirm-yes"
          onClick={() => { setBusy(true); onConfirm().catch((e) => { setError(reportError(t, e)); setBusy(false); }); }}>{action}</button>
      </div>
    </Modal>
  );
}
