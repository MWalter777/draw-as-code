import { useEffect, useMemo, useState } from 'react';
import { Copy, FilePlus2, LayoutTemplate, ListChecks, Search, Shapes, Trash2, FolderOpen, X } from 'lucide-react';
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
import { deleteDocs, listDocs, loadDoc, saveDoc, type DocMeta } from '../store/persist';
import { DND_MIME } from '../canvas/Canvas';
import { emptyDiagram, uid, type Diagram } from '../model/types';
import { useReactFlow } from '@xyflow/react';
import { addGroup, addNode } from '../store/actions';
import { AdSlot } from './AdSlot';

type Tab = 'shapes' | 'templates' | 'docs';

export function Library() {
  const tab = useStore((s) => s.leftTab);
  const setTab = (t: Tab) => useStore.getState().set({ leftTab: t });
  const t = useT();
  return (
    <div className="flex h-full flex-col">
      <div className="flex gap-1 border-b border-[var(--border)] p-2">
        <TabBtn active={tab === 'shapes'} onClick={() => setTab('shapes')} icon={<Shapes size={14} />} label={t('lib.shapes')} />
        <TabBtn active={tab === 'templates'} onClick={() => setTab('templates')} icon={<LayoutTemplate size={14} />} label={t('lib.templates')} />
        <TabBtn active={tab === 'docs'} onClick={() => setTab('docs')} icon={<FolderOpen size={14} />} label={t('lib.mine')} />
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto overflow-x-hidden">
        {tab === 'shapes' && <ShapePalette />}
        {tab === 'templates' && <TemplateGallery />}
        {tab === 'docs' && <MyDiagrams />}
      </div>
      <AdSlot />
    </div>
  );
}

function TabBtn({ active, onClick, icon, label }: { active: boolean; onClick: () => void; icon: React.ReactNode; label: string }) {
  return (
    <button
      onClick={onClick}
      className={`flex flex-1 items-center justify-center gap-1.5 rounded-lg px-2 py-1.5 text-[12px] font-medium transition ${active ? 'bg-[var(--accent-soft)] text-[var(--accent)]' : 'text-[var(--muted)] hover:bg-[var(--hover)]'}`}
    >
      {icon}{label}
    </button>
  );
}

function ShapePalette() {
  const [q, setQ] = useState('');
  const rf = useReactFlow();
  const t = useT();
  const locale = useLocale((s) => s.locale);
  const filter = (text: string) => text.toLowerCase().includes(q.toLowerCase());
  const shapes = SHAPES.filter((s) => !q || filter(s.title) || filter(shapeTitle(s.kind, locale)) || filter(s.kind) || s.aliases.some(filter) || s.keywords.some(filter));
  const groups = GROUPS.filter((g) => !q || filter(g.title) || filter(groupTitle(g.kind, locale)) || filter(g.kind));
  const cats = Object.keys(CATEGORY_META) as Category[];

  const center = () => {
    const el = document.querySelector('.react-flow') as HTMLElement | null;
    const r = el?.getBoundingClientRect();
    const jitter = () => (Math.random() - 0.5) * 80;
    return rf.screenToFlowPosition({ x: (r ? r.left + r.width / 2 : 600) + jitter(), y: (r ? r.top + r.height / 2 : 400) + jitter() });
  };

  return (
    <div className="p-3">
      <label className="mb-3 flex items-center gap-2 rounded-lg border border-[var(--border)] bg-[var(--input)] px-2.5 py-1.5">
        <Search size={14} className="text-[var(--muted)]" />
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={t('lib.searchShapes')} className="w-full bg-transparent text-[12.5px] outline-none placeholder:text-[var(--muted)]" />
      </label>
      {cats.map((c) => {
        const items = shapes.filter((s) => s.category === c);
        if (!items.length) return null;
        return (
          <section key={c} className="mb-3">
            <h4 className="mb-1.5 text-[10.5px] font-semibold uppercase tracking-wider text-[var(--muted)]">{categoryTitle(c, locale)}</h4>
            <div className="grid grid-cols-2 gap-1.5">
              {items.map((s) => (
                <button
                  key={s.kind}
                  draggable
                  onDragStart={(e) => { e.dataTransfer.setData(DND_MIME, `node:${s.kind}`); e.dataTransfer.effectAllowed = 'copy'; }}
                  onClick={() => { addNode(s.kind, center()); closeOnPhone(); }}
                  title={t('lib.shapeTip', { title: shapeTitle(s.kind, locale), what: shapeDoc(s.kind, locale).what, use: shapeDoc(s.kind, locale).use, code: `${s.kind}${s.aliases.length ? ` (${s.aliases.join(', ')})` : ''}` })}
                  className="dac-shape-btn group"
                  data-testid={`shape-${s.kind}`}
                >
                  <span className="grid h-7 w-7 shrink-0 place-items-center rounded-lg" style={{ background: `linear-gradient(135deg, ${CATEGORY_META[c].color2}, ${CATEGORY_META[c].color})` }}>
                    <svg width="16" height="16" dangerouslySetInnerHTML={{ __html: iconSvg(s.icon, 0, 0, 16, '#fff', 2.2) }} />
                  </span>
                  <span className="truncate text-left text-[12px] font-medium">{shapeTitle(s.kind, locale)}</span>
                </button>
              ))}
            </div>
          </section>
        );
      })}
      {groups.length > 0 && (
        <section className="mb-3">
          <h4 className="mb-1.5 text-[10.5px] font-semibold uppercase tracking-wider text-[var(--muted)]">{t('lib.containers')}</h4>
          <div className="grid grid-cols-2 gap-1.5">
            {groups.map((g) => (
              <button
                key={g.kind}
                draggable
                onDragStart={(e) => { e.dataTransfer.setData(DND_MIME, `group:${g.kind}`); e.dataTransfer.effectAllowed = 'copy'; }}
                onClick={() => { addGroup(g.kind, center()); closeOnPhone(); }}
                className="dac-shape-btn"
                title={t('lib.containerTip', { title: groupTitle(g.kind, locale) })}
              >
                <span className="grid h-7 w-7 shrink-0 place-items-center rounded-lg border-[1.5px] border-dashed" style={{ borderColor: g.color, background: `${g.color}14` }}>
                  <svg width="14" height="14" dangerouslySetInnerHTML={{ __html: iconSvg(GROUP_ICONS[g.kind], 0, 0, 14, g.color, 2.2) }} />
                </span>
                <span className="truncate text-left text-[12px] font-medium">{groupTitle(g.kind, locale)}</span>
              </button>
            ))}
          </div>
        </section>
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
  const [cat, setCat] = useState<TemplateCategory | 'All'>('All');
  const [q, setQ] = useState('');
  const t = useT();
  const locale = useLocale((s) => s.locale);
  const visible = TEMPLATES.filter((tp) => {
    const x = templateText(tp, locale);
    return (cat === 'All' || tp.category === cat) &&
      (!q || `${tp.name} ${tp.description} ${tp.category} ${x.name} ${x.description} ${templateCategoryTitle(tp.category, locale)}`.toLowerCase().includes(q.toLowerCase()));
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
  };

  return (
    <div className="grid gap-2.5 p-3">
      <label className="flex items-center gap-2 rounded-lg border border-[var(--border)] bg-[var(--input)] px-2.5 py-1.5">
        <Search size={14} className="text-[var(--muted)]" />
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={t('lib.searchTemplates', { count: TEMPLATES.length })} className="w-full bg-transparent text-[12.5px] outline-none placeholder:text-[var(--muted)]" />
      </label>
      <div className="flex flex-wrap gap-1">
        {(['All', ...TEMPLATE_CATEGORIES] as const).map((c) => {
          const n = c === 'All' ? TEMPLATES.length : TEMPLATES.filter((tp) => tp.category === c).length;
          return (
            <button key={c} onClick={() => setCat(c)} data-testid={`tcat-${c}`}
              className={`rounded-full border px-2 py-0.5 text-[11px] font-medium transition ${cat === c ? 'border-transparent bg-[var(--accent)] text-white' : 'border-[var(--border)] text-[var(--muted)] hover:bg-[var(--hover)]'}`}>
              {templateCategoryTitle(c, locale)} <span className="opacity-70">{n}</span>
            </button>
          );
        })}
      </div>
      {visible.length === 0 && <p className="py-4 text-center text-[12px] text-[var(--muted)]">{t('lib.noTemplates')}</p>}
      {visible.map((tp) => {
        const d = ready[tp.id];
        const thumb = d ? renderToSvg(d, { theme, padding: 24, idPrefix: `t-${tp.id}` }) : undefined;
        const txt = templateText(tp, locale);
        return (
          <button key={tp.id} onClick={() => { open(tp.id); closeOnPhone(); }} className="dac-card group overflow-hidden text-left" data-testid={`template-${tp.id}`}>
            <div className="dac-thumb aspect-[16/9] w-full overflow-hidden" style={{ background: PALETTES[theme].bg }}>
              {thumb ? (
                <div className="h-full w-full [&>svg]:h-full [&>svg]:w-full" dangerouslySetInnerHTML={{ __html: thumb.svg.replace(/width="\d+" height="\d+"/, 'preserveAspectRatio="xMidYMid meet"') }} />
              ) : (
                <div className="h-full w-full animate-pulse bg-[var(--hover)]" />
              )}
            </div>
            <div className="p-2.5">
              <div className="flex items-center justify-between gap-2">
                <div className="text-[12.5px] font-semibold">{txt.name}</div>
                <span className="shrink-0 text-[9.5px] font-semibold uppercase tracking-wide text-[var(--muted)]">{templateCategoryTitle(tp.category, locale)}</span>
              </div>
              <div className="mt-0.5 text-[11px] leading-4 text-[var(--muted)]">{txt.description}</div>
              {d && <div className="mt-1.5 text-[10.5px] font-medium text-[var(--accent)]">{d.flows.length === 1 ? t('lib.flow') : t('lib.flows', { count: d.flows.length })}</div>}
            </div>
          </button>
        );
      })}
    </div>
  );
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
    if (d) { load(d); }
  };
  const fresh = () => { void newDiagram(); };
  const dup = async (id: string) => {
    const d = await loadDoc(id);
    if (!d) return;
    await saveDoc({ ...d, id: uid(), name: `${d.name} ${tr('lib.copySuffix')}` });
    refresh();
  };
  const remove = async (ids: string[]) => {
    await deleteDocs(ids);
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
              <span className="text-[var(--muted)]">{t('lib.savedCount', { n: docs.length })}</span>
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
