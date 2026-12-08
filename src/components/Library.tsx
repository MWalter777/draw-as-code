import { trackEvent } from '../analytics/events';
import { useEffect, useMemo, useState } from 'react';
import { ChevronRight, Copy, FilePlus2, LayoutTemplate, ListChecks, Search, Shapes, Trash2, FolderOpen, X } from 'lucide-react';
import { CATEGORY_META, GROUPS, SHAPES, type Category } from '../library/shapes';
import { categoryTitle, groupTitle, shapeDoc, shapeTitle, templateCategoryTitle, templateText, tr } from '../i18n';
import { useLocale, useT } from '../store/locale';
import { isNarrow } from './useNarrow';

/** On phones the library is a drawer: close it once something was picked so the result is visible. */
const closeOnPhone = () => { if (isNarrow()) useStore.getState().set({ leftOpen: false }); };
import { TEMPLATES, TEMPLATE_CATEGORIES, type TemplateCategory } from '../library/templates';
import { loadTemplate } from '../library/load';
import { renderToSvg } from '../render/svg';
import { PALETTES } from '../render/theme';
import { iconSvg, GROUP_ICONS } from '../render/icons';
import { newDiagram } from './TopBar';
import { useStore } from '../store/diagram';
import { deleteDocs, listDocs, loadDoc, type DocMeta } from '../store/persist';
import { guestPersist, refreshGuestCount } from '../cloud/controller';
import { useCloud } from '../cloud/store';
import { GUEST_DIAGRAM_LIMIT } from '../cloud/limits';
import { ProjectsPanel } from './cloud/ProjectsPanel';
import { useCT } from './cloud/common';
import { DND_MIME } from '../canvas/Canvas';
import { emptyDiagram, uid, type Diagram } from '../model/types';
import { useReactFlow } from '@xyflow/react';
import { addGroup, addNode } from '../store/actions';

type Tab = 'shapes' | 'templates' | 'docs';

export function Library() {
  const tab = useStore((s) => s.leftTab);
  const setTab = (t: Tab) => useStore.getState().set({ leftTab: t });
  const t = useT();
  const ct = useCT();
  const signedIn = useCloud((s) => s.auth === 'signed_in');
  const saved = useCloud((s) => s.workspace?.projects.reduce((n, p) => n + p.diagrams.length, 0) ?? 0);
  const mine = (
    <TabBtn active={tab === 'docs'} onClick={() => setTab('docs')} icon={<FolderOpen size={14} />} highlight={signedIn}
      label={signedIn ? ct('pj.myProjects') : t('lib.mine')} badge={signedIn ? saved : undefined} testId="tab-mine" />
  );
  return (
    <div className="flex h-full flex-col">
      <div className="flex gap-1 border-b border-[var(--border)] p-2">
        {signedIn && mine}
        <TabBtn active={tab === 'shapes'} onClick={() => setTab('shapes')} icon={<Shapes size={14} />} label={t('lib.shapes')} />
        <TabBtn active={tab === 'templates'} onClick={() => setTab('templates')} icon={<LayoutTemplate size={14} />} label={t('lib.templates')} />
        {!signedIn && mine}
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto overflow-x-hidden">
        {tab === 'shapes' && <ShapePalette />}
        {tab === 'templates' && <TemplateGallery />}
        {tab === 'docs' && <MineTab />}
      </div>
    </div>
  );
}

function TabBtn({ active, onClick, icon, label, highlight, badge, testId }: { active: boolean; onClick: () => void; icon: React.ReactNode; label: string; highlight?: boolean; badge?: number; testId?: string }) {
  return (
    <button
      onClick={onClick}
      data-testid={testId}
      className={`flex min-w-0 flex-1 items-center justify-center gap-1.5 rounded-lg px-2 py-1.5 text-[12px] font-medium transition ${active ? 'bg-[var(--accent-soft)] text-[var(--accent)]' : highlight ? 'text-[var(--accent)] ring-1 ring-[var(--accent)]/40 hover:bg-[var(--hover)]' : 'text-[var(--muted)] hover:bg-[var(--hover)]'} ${highlight ? 'font-semibold' : ''}`}
    >
      {icon}<span className="truncate">{label}</span>
      {badge !== undefined && <span className="rounded-full bg-[var(--accent)] px-1.5 text-[10px] font-semibold leading-4 text-white tabular-nums">{badge}</span>}
    </button>
  );
}

/**
 * Which collapsible sections are open, remembered per browser under `key`. The first visit
 * opens `defaults` (the everyday categories), so the panel starts short.
 */
function useOpenSections(key: string, defaults: string[]) {
  const [open, setOpen] = useState<Set<string>>(() => new Set(defaults));
  useEffect(() => {
    try {
      const v = JSON.parse(localStorage.getItem(key) ?? 'null');
      if (Array.isArray(v)) setOpen(new Set(v.filter((x) => typeof x === 'string')));
    } catch { /* storage blocked or bad value */ }
  }, [key]);
  const toggle = (id: string) => setOpen((prev) => {
    const next = new Set(prev);
    if (next.has(id)) next.delete(id); else next.add(id);
    try { localStorage.setItem(key, JSON.stringify([...next])); } catch { /* storage blocked */ }
    return next;
  });
  return { open, toggle };
}

function Section({ id, title, count, open, onToggle, children, testId, list = false }: { id: string; title: string; count: number; open: boolean; onToggle: () => void; children: React.ReactNode; testId?: string; list?: boolean }) {
  return (
    <section className="border-b border-[var(--border)] last:border-b-0">
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={open}
        className="flex w-full items-center gap-1.5 px-1 py-2 text-left text-[10.5px] font-semibold uppercase tracking-wider text-[var(--muted)] hover:text-[var(--text)]"
        data-testid={testId ?? `lib-sec-${id}`}
      >
        <ChevronRight size={13} className={`shrink-0 transition-transform ${open ? 'rotate-90' : ''}`} />
        <span className="min-w-0 flex-1 truncate">{title}</span>
        <span className="rounded-full bg-[var(--hover)] px-1.5 text-[10px] font-medium normal-case tracking-normal">{count}</span>
      </button>
      {open && <div className={list ? 'grid gap-1.5 pb-2.5' : 'grid grid-cols-3 gap-1 pb-2.5'}>{children}</div>}
    </section>
  );
}

function ShapePalette() {
  const [q, setQ] = useState('');
  const { open, toggle } = useOpenSections('dac:lib-open', ['client', 'compute', 'data']);
  const rf = useReactFlow();
  const t = useT();
  const locale = useLocale((s) => s.locale);
  const filter = (text: string) => text.toLowerCase().includes(q.toLowerCase());
  const shapes = SHAPES.filter((s) => !q || filter(s.title) || filter(shapeTitle(s.kind, locale)) || filter(s.kind) || s.aliases.some(filter) || s.keywords.some(filter));
  const groups = GROUPS.filter((g) => !q || filter(g.title) || filter(groupTitle(g.kind, locale)) || filter(g.kind) || g.aliases.some(filter));
  const cats = Object.keys(CATEGORY_META) as Category[];
  // While searching, every matching category is shown open.
  const isOpen = (id: string) => !!q || open.has(id);

  const center = () => {
    const el = document.querySelector('.react-flow') as HTMLElement | null;
    const r = el?.getBoundingClientRect();
    const jitter = () => (Math.random() - 0.5) * 80;
    return rf.screenToFlowPosition({ x: (r ? r.left + r.width / 2 : 600) + jitter(), y: (r ? r.top + r.height / 2 : 400) + jitter() });
  };

  return (
    <div className="p-3">
      <label className="mb-1 flex items-center gap-2 rounded-lg border border-[var(--border)] bg-[var(--input)] px-2.5 py-1.5 focus-within:border-[var(--accent)] focus-within:ring-2 focus-within:ring-[var(--accent-soft)]">
        <Search size={14} className="text-[var(--muted)]" aria-hidden="true" />
        <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder={t('lib.searchShapes')} aria-label={t('lib.searchShapes')} className="w-full bg-transparent text-[12.5px] outline-none placeholder:text-[var(--muted)]" />
      </label>
      {cats.map((c) => {
        const items = shapes.filter((s) => s.category === c);
        if (!items.length) return null;
        return (
          <Section key={c} id={c} title={categoryTitle(c, locale)} count={items.length} open={isOpen(c)} onToggle={() => toggle(c)}>
            {items.map((s) => (
              <button
                key={s.kind}
                draggable
                onDragStart={(e) => { e.dataTransfer.setData(DND_MIME, `node:${s.kind}`); e.dataTransfer.effectAllowed = 'copy'; }}
                onClick={() => { addNode(s.kind, center()); closeOnPhone(); }}
                title={t('lib.shapeTip', { title: shapeTitle(s.kind, locale), what: shapeDoc(s.kind, locale).what, use: shapeDoc(s.kind, locale).use, code: `${s.kind}${s.aliases.length ? ` (${s.aliases.join(', ')})` : ''}` })}
                className="dac-shape-tile"
                data-testid={`shape-${s.kind}`}
              >
                <span className="grid h-7 w-7 shrink-0 place-items-center rounded-lg" style={{ background: `linear-gradient(135deg, ${CATEGORY_META[c].color2}, ${CATEGORY_META[c].color})` }}>
                  <svg width="16" height="16" dangerouslySetInnerHTML={{ __html: iconSvg(s.icon, 0, 0, 16, '#fff', 2.2) }} />
                </span>
                <span className="line-clamp-2 w-full break-words text-center text-[10.5px] font-medium leading-[1.2]">{shapeTitle(s.kind, locale)}</span>
              </button>
            ))}
          </Section>
        );
      })}
      {groups.length > 0 && (
        <Section id="containers" title={t('lib.containers')} count={groups.length} open={isOpen('containers')} onToggle={() => toggle('containers')}>
          {groups.map((g) => (
            <button
              key={g.kind}
              draggable
              onDragStart={(e) => { e.dataTransfer.setData(DND_MIME, `group:${g.kind}`); e.dataTransfer.effectAllowed = 'copy'; }}
              onClick={() => { addGroup(g.kind, center()); closeOnPhone(); }}
              className="dac-shape-tile"
              title={t('lib.containerTip', { title: groupTitle(g.kind, locale) })}
              data-testid={`container-${g.kind}`}
            >
              <span className="grid h-7 w-7 shrink-0 place-items-center rounded-lg border-[1.5px] border-dashed" style={{ borderColor: g.color, background: `${g.color}14` }}>
                <svg width="14" height="14" dangerouslySetInnerHTML={{ __html: iconSvg(GROUP_ICONS[g.kind], 0, 0, 14, g.color, 2.2) }} />
              </span>
              <span className="line-clamp-2 w-full break-words text-center text-[10.5px] font-medium leading-[1.2]">{groupTitle(g.kind, locale)}</span>
            </button>
          ))}
        </Section>
      )}
      <p className="mt-2 text-[11px] leading-4 text-[var(--muted)]">
        {t('lib.hint')}
      </p>
    </div>
  );
}

const thumbCache = new Map<string, Diagram>();

function TemplateGallery() {
  const theme = useStore((s) => s.theme);
  const [ready, setReady] = useState<Record<string, Diagram>>(() => Object.fromEntries(thumbCache));
  const load = useStore((s) => s.load);
  const toast = useStore((s) => s.toast);
  const [q, setQ] = useState('');
  const { open: openCats, toggle } = useOpenSections('dac:tpl-open', ['Architecture']);
  const t = useT();
  const locale = useLocale((s) => s.locale);
  const visible = TEMPLATES.filter((tp) => {
    const x = templateText(tp, locale);
    return !q || `${tp.name} ${tp.description} ${tp.category} ${x.name} ${x.description} ${templateCategoryTitle(tp.category, locale)}`.toLowerCase().includes(q.toLowerCase());
  });

  useEffect(() => {
    let alive = true;
    (async () => {
      for (const tp of TEMPLATES) {
        if (thumbCache.has(tp.id)) continue;
        const d = await loadTemplate(tp.id);
        thumbCache.set(tp.id, d);
        if (alive) setReady(Object.fromEntries(thumbCache));
      }
    })();
    return () => { alive = false; };
  }, []);

  const open = async (id: string) => {
    const d = structuredClone(thumbCache.get(id) ?? (await loadTemplate(id)));
    d.id = uid();
    load(d);
    const tp = TEMPLATES.find((x) => x.id === id);
    if (tp) d.name = templateText(tp).name;
    toast(tr('toast.templateLoaded', { name: d.name }), 'success');
    trackEvent('diagram_template_selected', { template_id: id, template_category: tp?.category, section: 'studio_library' });
    trackEvent('diagram_created', { source: 'template', template_id: id });
  };

  return (
    <div className="grid gap-2 p-3">
      <label className="flex items-center gap-2 rounded-lg border border-[var(--border)] bg-[var(--input)] px-2.5 py-1.5 focus-within:border-[var(--accent)] focus-within:ring-2 focus-within:ring-[var(--accent-soft)]">
        <Search size={14} className="text-[var(--muted)]" aria-hidden="true" />
        <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder={t('lib.searchTemplates', { count: TEMPLATES.length })} aria-label={t('lib.searchTemplates', { count: TEMPLATES.length })} className="w-full bg-transparent text-[12.5px] outline-none placeholder:text-[var(--muted)]" />
      </label>
      {visible.length === 0 && <p className="py-4 text-center text-[12px] text-[var(--muted)]">{t('lib.noTemplates')}</p>}
      <div>
        {TEMPLATE_CATEGORIES.map((c: TemplateCategory) => {
          const items = visible.filter((tp) => tp.category === c);
          if (!items.length) return null;
          // While searching, every category with a match is shown open.
          return (
            <Section key={c} id={c} testId={`tcat-${c}`} title={templateCategoryTitle(c, locale)} count={items.length} open={!!q || openCats.has(c)} onToggle={() => toggle(c)} list>
              {items.map((tp) => {
                const d = ready[tp.id];
                const thumb = d ? renderToSvg(d, { theme, padding: 24, idPrefix: `t-${tp.id}` }) : undefined;
                const txt = templateText(tp, locale);
                return (
                  <button key={tp.id} onClick={() => { open(tp.id); closeOnPhone(); }} className="dac-card group flex min-w-0 gap-2.5 p-2 text-left" data-testid={`template-${tp.id}`}>
                    <div className="dac-thumb h-[54px] w-[72px] shrink-0 overflow-hidden rounded-md border border-[var(--border)]" style={{ background: PALETTES[theme].bg }}>
                      {thumb ? (
                        <div className="h-full w-full [&>svg]:h-full [&>svg]:w-full" dangerouslySetInnerHTML={{ __html: thumb.svg.replace(/width="\d+" height="\d+"/, 'preserveAspectRatio="xMidYMid meet"') }} />
                      ) : (
                        <div className="h-full w-full animate-pulse bg-[var(--hover)]" />
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="line-clamp-2 text-[12px] font-semibold leading-tight">{txt.name}</div>
                      <div className="mt-0.5 line-clamp-2 text-[10.5px] leading-[1.35] text-[var(--muted)]">{txt.description}</div>
                      {d && <div className="mt-1 text-[10px] font-medium text-[var(--accent)]">{d.flows.length === 1 ? t('lib.flow') : t('lib.flows', { count: d.flows.length })}</div>}
                    </div>
                  </button>
                );
              })}
            </Section>
          );
        })}
      </div>
    </div>
  );
}

function MineTab() {
  const auth = useCloud((s) => s.auth);
  return auth === 'signed_in' ? <ProjectsPanel /> : <MyDiagrams />;
}

function MyDiagrams() {
  const [docs, setDocs] = useState<DocMeta[]>([]);
  const currentId = useStore((s) => s.diagram.id);
  const revision = useStore((s) => s.revision);
  const load = useStore((s) => s.load);
  const t = useT();
  const locale = useLocale((s) => s.locale);
  const [selecting, setSelecting] = useState(false);
  const [picked, setPicked] = useState<Set<string>>(new Set());
  /** Ids waiting for the "this cannot be undone" confirmation. */
  const [confirm, setConfirm] = useState<string[] | null>(null);
  const refresh = () => listDocs().then(setDocs);
  // Refresh after autosave has had a chance to run.
  useEffect(() => { const t = setTimeout(refresh, 900); return () => clearTimeout(t); }, [revision]);
  useEffect(() => { refresh(); }, []);
  // Forget picks for diagrams that no longer exist.
  useEffect(() => { setPicked((p) => new Set([...p].filter((id) => docs.some((d) => d.id === id)))); }, [docs]);

  const open = async (id: string) => {
    const d = await loadDoc(id);
    if (d) { load(d); trackEvent('diagram_opened', { source: 'my_diagrams' }); }
  };
  const fresh = () => { void newDiagram(); };
  const dup = async (id: string) => {
    const d = await loadDoc(id);
    if (!d) return;
    // A copy is a new diagram: it counts towards the browser limit.
    if ((await guestPersist({ ...d, id: uid(), name: `${d.name} ${tr('lib.copySuffix')}` }, 'load')) === 'blocked') {
      useCloud.getState().set({ dialog: { kind: 'guestLimit' } });
      return;
    }
    trackEvent('diagram_duplicated', { source: 'my_diagrams' });
    refresh();
  };
  const remove = async (ids: string[]) => {
    await deleteDocs(ids);
    void refreshGuestCount();
    trackEvent('diagram_deleted', { count: ids.length });
    // The open diagram was deleted: start a blank one without saving the deleted one again.
    if (ids.includes(currentId)) load(emptyDiagram(tr('app.untitled')));
    useStore.getState().toast(tr('lib.deleted', { n: ids.length }), 'success');
    setConfirm(null);
    setPicked(new Set());
    setSelecting(false);
    refresh();
  };
  const toggle = (id: string) => setPicked((p) => { const n = new Set(p); if (n.has(id)) n.delete(id); else n.add(id); return n; });
  const allPicked = docs.length > 0 && picked.size === docs.length;
  const fmt = useMemo(() => new Intl.DateTimeFormat(locale, { dateStyle: 'short', timeStyle: 'short' }), [locale]);

  return (
    <div className="p-3">
      <button onClick={fresh} className="dac-btn mb-3 w-full justify-center"><FilePlus2 size={14} /> {t('lib.newBlank')}</button>
      {docs.length === 0 && <p className="text-[12px] text-[var(--muted)]">{t('lib.nothingSaved')}</p>}

      {docs.length > 0 && (
        <div className="mb-2 flex min-h-[30px] items-center gap-2 text-[12px]">
          {selecting ? (
            <>
              <label className="flex cursor-pointer items-center gap-1.5 font-medium">
                <input type="checkbox" className="h-3.5 w-3.5 accent-[var(--accent)]" checked={allPicked} onChange={() => setPicked(allPicked ? new Set() : new Set(docs.map((d) => d.id)))} data-testid="mine-select-all" />
                {t('lib.selectAll')}
              </label>
              <span className="ml-auto text-[var(--muted)]" data-testid="mine-picked">{t('lib.selected', { n: picked.size })}</span>
              <button className="dac-icon-btn" onClick={() => { setSelecting(false); setPicked(new Set()); setConfirm(null); }} title={t('common.cancel')} aria-label={t('common.cancel')} data-testid="mine-cancel"><X size={14} /></button>
            </>
          ) : (
            <>
              <span className="text-[var(--muted)]" data-testid="mine-count">{t('lib.savedCount', { n: docs.length })} · {docs.length}/{GUEST_DIAGRAM_LIMIT}</span>
              <button className="dac-btn ml-auto !h-7 !px-2 text-[12px]" onClick={() => { setSelecting(true); setConfirm(null); }} data-testid="mine-select"><ListChecks size={13} /> {t('lib.select')}</button>
            </>
          )}
        </div>
      )}

      {selecting && picked.size > 0 && !confirm && (
        <button className="dac-btn mb-2 w-full justify-center !border-rose-300 !text-rose-600 hover:!bg-rose-500/10" onClick={() => setConfirm([...picked])} data-testid="mine-delete-selected">
          <Trash2 size={14} /> {t('lib.deleteSelected', { n: picked.size })}
        </button>
      )}

      {confirm && (
        <div className="mb-2 grid gap-2 rounded-xl border border-rose-300 bg-rose-500/10 p-2.5 text-[12px]" role="alertdialog" aria-live="assertive" data-testid="mine-confirm">
          <p className="font-medium text-rose-700 dark:text-rose-300">{t('lib.confirmDelete', { n: confirm.length })}</p>
          <div className="flex gap-2">
            <button className="dac-btn flex-1 justify-center !border-rose-500 !bg-rose-600 !text-white hover:!bg-rose-700" onClick={() => { void remove(confirm); }} data-testid="mine-confirm-yes"><Trash2 size={13} /> {t('common.delete')}</button>
            <button className="dac-btn flex-1 justify-center" onClick={() => setConfirm(null)} data-testid="mine-confirm-no">{t('common.cancel')}</button>
          </div>
        </div>
      )}

      <ul className="grid grid-cols-[minmax(0,1fr)] gap-1.5" data-testid="mine-list">
        {docs.map((m) => {
          const on = picked.has(m.id);
          return (
            <li key={m.id} className={`dac-card flex min-w-0 items-center gap-1.5 py-2 pl-2.5 pr-1 ${m.id === currentId ? 'ring-2 ring-[var(--accent)]' : ''} ${on ? '!border-[var(--accent)]' : ''}`} data-testid="mine-item">
              {selecting && (
                <input type="checkbox" className="h-3.5 w-3.5 shrink-0 accent-[var(--accent)]" checked={on} onChange={() => toggle(m.id)} aria-label={m.name} data-testid="mine-check" />
              )}
              <button className="min-w-0 flex-1 text-left" onClick={() => { if (selecting) toggle(m.id); else { void open(m.id); closeOnPhone(); } }}>
                <div className="truncate text-[12.5px] font-medium">{m.name}</div>
                <div className="truncate text-[10.5px] text-[var(--muted)]">{t('lib.nodesCount', { n: m.nodes })} · {fmt.format(m.updatedAt)}</div>
              </button>
              {!selecting && (
                <div className="flex shrink-0 items-center">
                  <button className="dac-icon-btn !h-7 !w-7" title={t('common.duplicate')} aria-label={t('common.duplicate')} onClick={() => { void dup(m.id); }} data-testid="mine-dup"><Copy size={14} /></button>
                  <button className="dac-icon-btn !h-7 !w-7 hover:!text-rose-500" title={t('common.delete')} aria-label={t('common.delete')} onClick={() => setConfirm([m.id])} data-testid="mine-delete"><Trash2 size={14} /></button>
                </div>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
