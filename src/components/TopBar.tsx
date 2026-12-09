import { useEffect, useRef, useState } from 'react';
import { Check, Code2, Command, Download, FilePlus2, FileText, Heart, MessageSquarePlus, Languages, ShieldCheck, Github, GraduationCap, Link2, Moon, MoreVertical, PanelLeft, PanelRight, Redo2, Sparkles, Sun, Undo2, Upload, Wand2 } from 'lucide-react';
import { startTour } from './Tour';
import { shareUrl } from '../io/share';
import { useCloud } from '../cloud/store';
import { shareLinkFor } from '../cloud/shareLink';
import { useStore } from '../store/diagram';
import { runAutoLayout } from '../store/actions';
import { importAny } from '../io/importAny';
import { tr } from '../i18n';
import { useLocale, useT } from '../store/locale';
import { LOCALES } from '../i18n';
import { useSupport } from '../store/support';
import { SUPPORT_ENABLED } from '../support/config';
import { LogoMark } from './LogoMark';
import { useFeedback } from './FeedbackDialog';
import { emptyDiagram } from '../model/types';
import { persistBeforeSwitch } from '../cloud/controller';
import { CloudStatus } from './cloud/CloudStatus';
import { AccountButton } from './cloud/Account';
import { trackEvent } from '../analytics/events';
import { diagramSize } from '../analytics/studio';

/** Saves the current diagram (it stays in "Mine") and opens an empty one. */
export async function newDiagram() {
  const { load, toast } = useStore.getState();
  await persistBeforeSwitch();
  load(emptyDiagram(tr('app.untitled')));
  toast(tr('toast.newDiagram'), 'success');
  trackEvent('diagram_created', { source: 'new_button' });
}

export function useImportFile() {
  const load = useStore((s) => s.load);
  const toast = useStore((s) => s.toast);
  return async (file: File) => {
    try {
      const text = await file.text();
      const r = await importAny(text, file.name);
      load(r.diagram);
      trackEvent('diagram_imported', { format: r.format, ...diagramSize() });
      trackEvent('diagram_created', { source: 'import', format: r.format });
      toast(tr('toast.imported', { format: r.format, nodes: r.diagram.nodes.length, edges: r.diagram.edges.length }), 'success');
      for (const w of r.warnings) toast(w, 'info');
    } catch (e) {
      toast(tr('toast.importFailed', { error: (e as Error).message }), 'error');
      trackEvent('diagram_import_failed', { source: 'file', error_type: 'unreadable' });
    }
  };
}

export function TopBar() {
  const name = useStore((s) => s.diagram.name);
  const theme = useStore((s) => s.theme);
  const codeOpen = useStore((s) => s.codeOpen);
  const canUndo = useStore((s) => s.past.length > 0);
  const canRedo = useStore((s) => s.future.length > 0);
  const { set, undo, redo } = useStore.getState();
  const fileRef = useRef<HTMLInputElement>(null);
  const importFile = useImportFile();
  const leftOpen = useStore((s) => s.leftOpen);
  const rightOpen = useStore((s) => s.rightOpen);
  const [more, setMore] = useState(false);
  const moreBtn = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!more) return;
    const items = () => [...(menuRef.current?.querySelectorAll<HTMLElement>('[role^=menuitem]') ?? [])].filter((el) => el.getClientRects().length > 0);
    items()[0]?.focus();
    const onKey = (e: KeyboardEvent) => {
      const list = items();
      const i = list.indexOf(document.activeElement as HTMLElement);
      if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); setMore(false); moreBtn.current?.focus(); }
      else if (e.key === 'ArrowDown') { e.preventDefault(); list[(i + 1) % list.length]?.focus(); }
      else if (e.key === 'ArrowUp') { e.preventDefault(); list[(i - 1 + list.length) % list.length]?.focus(); }
      else if (e.key === 'Home') { e.preventDefault(); list[0]?.focus(); }
      else if (e.key === 'End') { e.preventDefault(); list[list.length - 1]?.focus(); }
      else if (e.key === 'Tab') setMore(false);
    };
    document.addEventListener('keydown', onKey, true);
    return () => document.removeEventListener('keydown', onKey, true);
  }, [more]);
  const t = useT();
  const locale = useLocale((s) => s.locale);
  const setLocale = useLocale((s) => s.setLocale);

  const copyShareLink = async () => {
    const { diagram, toast } = useStore.getState();
    trackEvent('share_button_clicked', { section: 'top_bar' });
    const { active, workspace } = useCloud.getState();
    const project = workspace?.projects.find((p) => p.id === active?.projectId);
    const link = shareLinkFor(active, project?.visibility, location.origin);
    if (link.kind === 'not_saved') { toast(t('toast.linkNotSaved'), 'info'); return; }
    if (link.kind === 'cloud') {
      // A link to the saved diagram: access is checked when it is opened (no content in the URL).
      try {
        await navigator.clipboard.writeText(link.url);
        trackEvent('share_link_copied', { method: 'clipboard' });
        toast(link.visibility === 'private' ? t('toast.linkPrivate') : t('toast.linkPublic', { name: project?.name ?? '' }), link.visibility === 'private' ? 'success' : 'info');
      } catch {
        toast(t('toast.clipboardFail'), 'error');
      }
      return;
    }
    const url = shareUrl(diagram);
    trackEvent('share_link_created', { size_kb: Math.round(url.length / 100) / 10, ...diagramSize() });
    try {
      await navigator.clipboard.writeText(url);
      trackEvent('share_link_copied', { method: 'clipboard' });
      toast(url.length > 8000 ? t('toast.linkLong', { kb: Math.round(url.length / 1000) }) : t('toast.linkCopied'), 'success');
    } catch {
      toast(t('toast.clipboardFail'), 'error');
      trackEvent('share_link_failed', { error_type: 'clipboard_blocked' });
    }
  };

  const L = ({ children }: { children: React.ReactNode }) => <span className="dac-label">{children}</span>;
  // Focus goes back to the menu button first, so a dialog opened from the menu returns focus there.
  const run = (f: () => void) => () => { setMore(false); moreBtn.current?.focus(); f(); };
  const toggleTheme = () => set({ theme: theme === 'dark' ? 'light' : 'dark' });

  return (
    <header className="relative flex h-12 shrink-0 items-center gap-1 border-b border-[var(--border)] bg-[var(--panel)] px-2 sm:gap-2 sm:px-3">
      <button className="dac-icon-btn dac-only-narrow" onClick={() => set({ leftOpen: !leftOpen, rightOpen: false, codeOpen: false })} title={t('top.library')} aria-label={t('top.library')} aria-pressed={leftOpen} data-testid="toggle-library">
        <PanelLeft size={17} />
      </button>
      <a href={locale === 'en' ? '/home?lang=en' : `/${locale}/home?lang=${locale}`} className="flex items-center gap-2 rounded-lg pr-1" title={t('common.home')} aria-label={t('common.home')} data-testid="home-link">
        <div className="grid h-7 w-7 shrink-0 place-items-center rounded-lg bg-gradient-to-br from-indigo-500 to-violet-500 shadow-sm shadow-indigo-500/30">
          <LogoMark size={23} />
        </div>
        <span className="dac-hide-phone text-[14px] font-bold tracking-tight">draw<span className="text-[var(--accent)]">-as-</span>code</span>
      </a>
      <div className="dac-hide-narrow mx-1 h-5 w-px bg-[var(--border)]" />
      <span className="dac-hide-narrow min-w-0 max-w-[280px] truncate text-[13px] text-[var(--muted)]" data-testid="doc-title">{name}</span>

      <div className="ml-auto flex items-center gap-1">
        <CloudStatus />
        <AccountButton />
        <button className="dac-icon-btn" disabled={!canUndo} onClick={undo} title={t('top.undo')} aria-label={t('top.undo')}><Undo2 size={16} /></button>
        <button className="dac-icon-btn" disabled={!canRedo} onClick={redo} title={t('top.redo')} aria-label={t('top.redo')}><Redo2 size={16} /></button>
        <div className="mx-1 h-5 w-px bg-[var(--border)]" />
        <button className="dac-btn" onClick={() => { void newDiagram(); }} title={t('top.newTitle')} aria-label={t('top.new')} data-testid="new-btn"><FilePlus2 size={14} /> <L>{t('top.new')}</L></button>
        <button className={`dac-btn ${codeOpen ? '!border-[var(--accent)] !text-[var(--accent)]' : ''}`} onClick={() => set({ codeOpen: !codeOpen, leftOpen: false, rightOpen: false })} title={t('top.codeTitle')} aria-label={t('top.code')} data-testid="toggle-code">
          <Code2 size={14} /> <L>{t('top.code')}</L>
        </button>
        <button className="dac-btn dac-ai-btn" onClick={() => set({ aiOpen: true })} title={t('top.aiTitle')} aria-label={t('top.ai')} data-testid="ai-btn"><Sparkles size={14} /> <L>{t('top.ai')}</L></button>
        <button className="dac-btn dac-btn-primary" onClick={() => set({ exportOpen: true })} title={t('top.exportTitle')} aria-label={t('top.export')} data-testid="export-btn"><Download size={14} /> <L>{t('top.export')}</L></button>
        <input
          ref={fileRef}
          type="file"
          hidden
          accept=".json,.drawio,.dio,.xml,.mmd,.mermaid,.md,.txt,.dac"
          data-testid="import-input"
          onChange={(e) => { const f = e.target.files?.[0]; if (f) importFile(f); e.target.value = ''; }}
        />
        <div className="dac-hide-narrow mx-1 h-5 w-px bg-[var(--border)]" />
        <button className="dac-btn dac-hide-narrow" onClick={() => useFeedback.getState().openDialog()} title={t('fb.title')} aria-label={t('fb.button')} data-track="feedback_opened" data-track-id="feedback-btn" data-track-section="top_bar" data-testid="feedback-btn"><MessageSquarePlus size={14} /> <L>{t('fb.button')}</L></button>
        {SUPPORT_ENABLED && <button className="dac-btn dac-hide-narrow dac-support-pill" onClick={() => useSupport.getState().openDialog()} title={t('support.button')} aria-label={t('support.button')} data-track="support_clicked" data-track-id="support-btn" data-track-section="top_bar" data-testid="support-btn"><Heart size={14} fill="currentColor" /> <L>{t('support.short')}</L></button>}
        <div className="relative">
          <button ref={moreBtn} className="dac-icon-btn" onClick={() => setMore(!more)} title={t('top.more')} aria-label={t('top.more')} aria-haspopup="menu" aria-expanded={more} data-testid="more-btn"><MoreVertical size={17} /></button>
          {more && (
            <>
              <div className="fixed inset-0 z-[69]" onClick={() => setMore(false)} />
              <div ref={menuRef} className="dac-menu max-h-[calc(100dvh-64px)] overflow-y-auto" role="menu" aria-label={t('top.more')} data-testid="more-menu">
                <button role="menuitem" onClick={run(() => fileRef.current?.click())} data-testid="import-btn"><Upload size={15} /> {t('top.menu.import')}</button>
                <button role="menuitem" onClick={run(() => set({ repoOpen: true }))} data-testid="repo-btn"><Github size={15} /> {t('top.github')}</button>
                <button role="menuitem" onClick={run(copyShareLink)} data-testid="share-btn"><Link2 size={15} /> {t('top.menu.share')}</button>
                <div className="dac-menu-sep" role="separator" />
                <button role="menuitem" onClick={run(() => runAutoLayout())} data-testid="layout-btn"><Wand2 size={15} /> {t('top.menu.layout')}</button>
                <button role="menuitem" onClick={run(startTour)} data-testid="tour-btn"><GraduationCap size={15} /> {t('top.menu.tour')}</button>
                <button role="menuitem" onClick={run(() => set({ paletteOpen: true }))}><Command size={15} /> {t('top.menu.commands')}</button>
                <button role="menuitem" onClick={run(toggleTheme)} data-testid="theme-toggle">{theme === 'dark' ? <Sun size={15} /> : <Moon size={15} />} {theme === 'dark' ? t('top.menu.light') : t('top.menu.dark')}</button>
                <div className="dac-menu-sep dac-only-narrow" role="separator" />
                <button role="menuitem" className="dac-only-narrow" onClick={run(() => useFeedback.getState().openDialog())} data-track="feedback_opened" data-track-id="more-feedback" data-track-section="top_bar_menu" data-testid="more-feedback"><MessageSquarePlus size={15} /> {t('fb.title')}</button>
                {SUPPORT_ENABLED && <button role="menuitem" className="dac-only-narrow" onClick={run(() => useSupport.getState().openDialog())} data-track="support_clicked" data-track-id="more-support" data-track-section="top_bar_menu" data-testid="more-support"><Heart size={15} className="text-rose-500" /> {t('support.button')}</button>}
                <div className="dac-menu-sep" role="separator" />
                <a role="menuitem" href={`${locale === 'en' ? '' : `/${locale}`}/terms`} target="_blank" rel="noopener"><FileText size={15} /> {t('common.terms')}</a>
                <a role="menuitem" href={`${locale === 'en' ? '' : `/${locale}`}/privacy`} target="_blank" rel="noopener"><ShieldCheck size={15} /> {t('common.privacy')}</a>
                <div className="dac-menu-sep" role="separator" />
                <div className="dac-menu-head">{t('common.language')}</div>
                {LOCALES.map((l) => (
                  <button key={l.id} role="menuitemradio" aria-checked={l.id === locale} onClick={run(() => setLocale(l.id))} data-testid={`more-lang-${l.id}`}>
                    <Languages size={15} /> <span className="flex-1">{l.name}</span>{l.id === locale && <Check size={14} className="text-[var(--accent)]" />}
                  </button>
                ))}
              </div>
            </>
          )}
        </div>
        <button className="dac-icon-btn dac-only-narrow" onClick={() => set({ rightOpen: !rightOpen, leftOpen: false, codeOpen: false })} title={t('top.details')} aria-label={t('top.details')} aria-pressed={rightOpen} data-testid="toggle-details">
          <PanelRight size={17} />
        </button>
      </div>
    </header>
  );
}
