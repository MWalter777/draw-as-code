import { useEffect, useRef, useState } from 'react';
import {
  AlignCenterHorizontal, AlignCenterVertical, AlignEndHorizontal, AlignEndVertical, AlignStartHorizontal, AlignStartVertical,
  AlignHorizontalSpaceAround, AlignVerticalSpaceAround, ArrowLeftRight, Trash2, Wand2,
} from 'lucide-react';
import { useStore } from '../store/diagram';
import { alignSelection, deleteSelection, renameId, runAutoLayout, type Align } from '../store/actions';
import { GROUPS, SHAPES, CATEGORY_META, shapeOf } from '../library/shapes';
import { categoryTitle, groupDoc, groupTitle, shapeDoc, shapeTitle } from '../i18n';
import { useLocale, useT } from '../store/locale';
import type { Category } from '../library/shapes';
import type { DEdge, DGroup, DNode, EdgeStyle } from '../model/types';
import { descendantGroupIds } from '../model/geometry';

export function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="mb-3 block">
      <span className="mb-1 block text-[11px] font-medium text-[var(--muted)]">{label}</span>
      {children}
    </label>
  );
}

/** Text input that commits on blur/Enter (one undo step per edit). */
export function CommitInput({ value, onCommit, testId, focusKey, ...rest }: { value: string; onCommit: (v: string) => void; testId?: string; focusKey?: string } & Omit<React.InputHTMLAttributes<HTMLInputElement>, 'value' | 'onChange'>) {
  const [v, setV] = useState(value);
  const ref = useRef<HTMLInputElement>(null);
  // Enter commits and then blurs; remember what was committed so blur doesn't commit again.
  const committed = useRef(value);
  useEffect(() => { setV(value); committed.current = value; }, [value]);
  useEffect(() => {
    if (!focusKey) return;
    const h = (e: Event) => { if ((e as CustomEvent).detail === focusKey) { ref.current?.focus(); ref.current?.select(); } };
    window.addEventListener('dac:focus-label', h);
    return () => window.removeEventListener('dac:focus-label', h);
  }, [focusKey]);
  const commit = () => { if (v !== committed.current) { committed.current = v; onCommit(v); } };
  return (
    <input
      ref={ref}
      {...rest}
      data-testid={testId}
      className={`dac-input ${rest.className ?? ''}`}
      value={v}
      onChange={(e) => setV(e.target.value)}
      onBlur={commit}
      onKeyDown={(e) => { if (e.key === 'Enter') { commit(); (e.target as HTMLInputElement).blur(); } if (e.key === 'Escape') { setV(value); (e.target as HTMLInputElement).blur(); } }}
    />
  );
}

/** Multi-line text that commits on blur or Ctrl/Cmd+Enter (one undo step per edit). */
export function CommitTextarea({ value, onCommit, testId, placeholder, rows = 3 }: { value: string; onCommit: (v: string) => void; testId?: string; placeholder?: string; rows?: number }) {
  const [v, setV] = useState(value);
  const committed = useRef(value);
  useEffect(() => { setV(value); committed.current = value; }, [value]);
  const commit = () => { if (v !== committed.current) { committed.current = v; onCommit(v); } };
  return (
    <textarea
      data-testid={testId}
      className="dac-input min-h-[64px] resize-y leading-5"
      rows={rows}
      value={v}
      placeholder={placeholder}
      onChange={(e) => setV(e.target.value)}
      onBlur={commit}
      onKeyDown={(e) => {
        if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { commit(); (e.target as HTMLTextAreaElement).blur(); }
        if (e.key === 'Escape') { setV(value); (e.target as HTMLTextAreaElement).blur(); }
      }}
    />
  );
}

/** "What is this?" card: plain-language explanation of an element type. */
export function AboutKind({ kind }: { kind: DNode['kind'] }) {
  const shape = shapeOf(kind);
  const locale = useLocale((s) => s.locale);
  const t = useT();
  const doc = shapeDoc(kind, locale);
  const color = CATEGORY_META[shape.category].color;
  return (
    <section className="dac-about" style={{ ['--c' as string]: color }} data-testid="node-about">
      <div className="dac-about-title">{t('insp.about', { title: shapeTitle(kind, locale) })}</div>
      <dl>
        <dt>{t('insp.what')}</dt><dd>{doc.what}</dd>
        <dt>{t('insp.use')}</dt><dd>{doc.use}</dd>
        <dt>{t('insp.how')}</dt><dd>{doc.how}</dd>
        <dt>{t('insp.examples')}</dt><dd>{doc.examples.join(' · ')}</dd>
      </dl>
    </section>
  );
}

/** Terms / privacy links in the current language (opened in a new tab so the work stays open). */
export function LegalLinks() {
  const t = useT();
  const locale = useLocale((s) => s.locale);
  const p = locale === 'en' ? '' : `/${locale}`;
  return (
    <div className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-[var(--muted)]" data-testid="studio-legal">
      <a href={`${p}/terms`} target="_blank" rel="noopener" className="underline-offset-2 hover:text-[var(--text)] hover:underline">{t('common.terms')}</a>
      <a href={`${p}/privacy`} target="_blank" rel="noopener" className="underline-offset-2 hover:text-[var(--text)] hover:underline">{t('common.privacy')}</a>
    </div>
  );
}

export function Inspector() {
  const d = useStore((s) => s.diagram);
  const sel = useStore((s) => s.selection);
  const total = sel.nodes.length + sel.groups.length + sel.edges.length;

  if (sel.nodes.length > 1 || total > 1) return <MultiInspector count={total} nodeCount={sel.nodes.length} />;
  const node = sel.nodes[0] ? d.nodes.find((n) => n.id === sel.nodes[0]) : undefined;
  if (node) return <NodeInspector node={node} />;
  const group = sel.groups[0] ? d.groups.find((g) => g.id === sel.groups[0]) : undefined;
  if (group) return <GroupInspector group={group} />;
  const edge = sel.edges[0] ? d.edges.find((e) => e.id === sel.edges[0]) : undefined;
  if (edge) return <EdgeInspector edge={edge} />;
  return <DiagramInspector />;
}

function Header({ title, subtitle, onDelete }: { title: string; subtitle?: string; onDelete?: () => void }) {
  const t = useT();
  return (
    <div className="mb-4 flex items-start justify-between">
      <div>
        <div className="text-[13px] font-semibold">{title}</div>
        {subtitle && <div className="text-[11px] text-[var(--muted)]">{subtitle}</div>}
      </div>
      {onDelete && <button className="dac-icon-btn hover:!text-rose-500" title={t('insp.delete')} onClick={onDelete}><Trash2 size={14} /></button>}
    </div>
  );
}

function DiagramInspector() {
  const d = useStore((s) => s.diagram);
  const update = useStore((s) => s.update);
  const ambient = useStore((s) => s.ambient);
  const set = useStore((s) => s.set);
  const t = useT();
  return (
    <div className="p-4">
      <Header title={t('insp.diagram')} subtitle={t('insp.counts', { nodes: d.nodes.length, edges: d.edges.length, groups: d.groups.length, flows: d.flows.length })} />
      <Field label={t('insp.name')}><CommitInput value={d.name} onCommit={(name) => update((x) => ({ ...x, name }), { origin: 'panel' })} testId="diagram-name" /></Field>
      <Field label={t('insp.direction')}>
        <div className="dac-seg">
          {(['LR', 'TB'] as const).map((dir) => (
            <button key={dir} className={d.direction === dir ? 'on' : ''} aria-pressed={d.direction === dir} onClick={() => update((x) => ({ ...x, direction: dir }), { origin: 'panel' })}>
              {dir === 'LR' ? t('insp.lr') : t('insp.tb')}
            </button>
          ))}
        </div>
      </Field>
      <button className="dac-btn mb-4 w-full justify-center" onClick={() => runAutoLayout()}><Wand2 size={14} /> {t('insp.autoLayout')}</button>
      <label className="flex items-center justify-between rounded-lg border border-[var(--border)] px-3 py-2 text-[12px]">
        <span>
          <span className="font-medium">{t('insp.ambient')}</span>
          <span className="block text-[11px] text-[var(--muted)]">{t('insp.ambientSub')}</span>
        </span>
        <input type="checkbox" checked={ambient} onChange={(e) => set({ ambient: e.target.checked })} className="dac-switch" />
      </label>
      <div className="mt-5 rounded-lg bg-[var(--hover)] p-3 text-[11.5px] leading-5 text-[var(--muted)]">
        <div className="mb-1 font-semibold text-[var(--text)]">{t('insp.tips')}</div>
        {t('insp.tipsText')}
      </div>
      <LegalLinks />
    </div>
  );
}

function NodeInspector({ node }: { node: DNode }) {
  const d = useStore((s) => s.diagram);
  const update = useStore((s) => s.update);
  const patch = (p: Partial<DNode>) => update((x) => ({ ...x, nodes: x.nodes.map((n) => (n.id === node.id ? clean({ ...n, ...p }) : n)) }), { origin: 'panel' });
  const incoming = d.edges.filter((e) => e.to === node.id).length;
  const outgoing = d.edges.filter((e) => e.from === node.id).length;
  const t = useT();
  const locale = useLocale((s) => s.locale);
  return (
    <div className="p-4">
      <Header title={node.label} subtitle={t('insp.inOut', { in: incoming, out: outgoing })} onDelete={deleteSelection} />
      <Field label={t('insp.label')}><CommitInput value={node.label} onCommit={(label) => patch({ label })} focusKey={node.id} testId="node-label" /></Field>
      <Field label={t('insp.comment')}>
        <CommitTextarea
          value={node.comment ?? ''}
          onCommit={(v) => patch({ comment: v.replace(/\s+/g, ' ').trim() || undefined })}
          testId="node-comment"
          placeholder={t('insp.commentPh')}
        />
      </Field>
      <Field label={t('insp.id')}><CommitInput value={node.id} onCommit={(v) => renameId(node.id, v)} className="font-mono" /></Field>
      <Field label={t('insp.type')}>
        <select className="dac-input" value={node.kind} onChange={(e) => patch({ kind: e.target.value as DNode['kind'] })}>
          {(Object.keys(CATEGORY_META) as Category[]).map((cat) => (
            <optgroup key={cat} label={categoryTitle(cat, locale)}>
              {SHAPES.filter((s) => s.category === cat).map((s) => <option key={s.kind} value={s.kind}>{shapeTitle(s.kind, locale)}</option>)}
            </optgroup>
          ))}
        </select>
      </Field>
      <Field label={t('insp.container')}>
        <select className="dac-input" value={node.groupId ?? ''} onChange={(e) => patch({ groupId: e.target.value || undefined })}>
          <option value="">{t('common.none')}</option>
          {d.groups.map((g) => <option key={g.id} value={g.id}>{g.label}</option>)}
        </select>
      </Field>
      <Field label={t('insp.color')}>
        <div className="flex items-center gap-2">
          {['', '#6366f1', '#0ea5e9', '#10b981', '#f59e0b', '#f43f5e', '#8b5cf6', '#64748b'].map((c) => (
            <button
              key={c || 'auto'}
              onClick={() => patch({ color: c || undefined })}
              className={`h-6 w-6 rounded-full border-2 ${(node.color ?? '') === c ? 'border-[var(--text)]' : 'border-transparent'}`}
              style={{ background: c || 'conic-gradient(#0ea5e9,#6366f1,#10b981,#f59e0b,#0ea5e9)' }}
              title={c || t('insp.colorAuto')}
            />
          ))}
        </div>
      </Field>
      <AboutKind kind={node.kind} />
    </div>
  );
}

function GroupInspector({ group }: { group: DGroup }) {
  const d = useStore((s) => s.diagram);
  const update = useStore((s) => s.update);
  const patch = (p: Partial<DGroup>) => update((x) => ({ ...x, groups: x.groups.map((g) => (g.id === group.id ? clean({ ...g, ...p }) : g)) }), { origin: 'panel' });
  const blocked = new Set([group.id, ...descendantGroupIds(d, group.id)]);
  const t = useT();
  const locale = useLocale((s) => s.locale);
  return (
    <div className="p-4">
      <Header title={group.label} subtitle={t('insp.containerSub')} onDelete={deleteSelection} />
      <Field label={t('insp.label')}><CommitInput value={group.label} onCommit={(label) => patch({ label })} /></Field>
      <Field label={t('insp.id')}><CommitInput value={group.id} onCommit={(v) => renameId(group.id, v)} className="font-mono" /></Field>
      <Field label={t('insp.kind')}>
        <select className="dac-input" value={group.kind} onChange={(e) => patch({ kind: e.target.value as DGroup['kind'] })}>
          {GROUPS.map((g) => <option key={g.kind} value={g.kind}>{groupTitle(g.kind, locale)}</option>)}
        </select>
      </Field>
      <Field label={t('insp.inside')}>
        <select className="dac-input" value={group.parentId ?? ''} onChange={(e) => patch({ parentId: e.target.value || undefined })}>
          <option value="">{t('insp.topLevel')}</option>
          {d.groups.filter((g) => !blocked.has(g.id)).map((g) => <option key={g.id} value={g.id}>{g.label}</option>)}
        </select>
      </Field>
      <p className="text-[11px] text-[var(--muted)]">{t('insp.keepsContents')}</p>
      <section className="dac-about mt-4" style={{ ['--c' as string]: GROUPS.find((g) => g.kind === group.kind)?.color }}>
        <div className="dac-about-title">{t('insp.about', { title: groupTitle(group.kind, locale) })}</div>
        <dl><dt>{t('insp.what')}</dt><dd>{groupDoc(group.kind, locale).what}</dd><dt>{t('insp.use')}</dt><dd>{groupDoc(group.kind, locale).use}</dd></dl>
      </section>
    </div>
  );
}

function EdgeInspector({ edge }: { edge: DEdge }) {
  const d = useStore((s) => s.diagram);
  const update = useStore((s) => s.update);
  const patch = (p: Partial<DEdge>) => update((x) => ({ ...x, edges: x.edges.map((e) => (e.id === edge.id ? clean({ ...e, ...p }) : e)) }), { origin: 'panel' });
  const label = (id: string) => d.nodes.find((n) => n.id === id)?.label ?? id;
  const reverse = () => {
    const id = `${edge.to}->${edge.from}`;
    if (d.edges.some((e) => e.id === id)) return;
    update((x) => ({ ...x, edges: x.edges.map((e) => (e.id === edge.id ? { ...e, id, from: edge.to, to: edge.from } : e)) }), { origin: 'panel' });
    useStore.getState().select({ edges: [id] });
  };
  const t = useT();
  const styles: { v: EdgeStyle; t: string }[] = [{ v: 'sync', t: t('insp.sync') }, { v: 'async', t: t('insp.async') }, { v: 'emphasis', t: t('insp.emphasis') }];
  return (
    <div className="p-4">
      <Header title={`${label(edge.from)} → ${label(edge.to)}`} subtitle={t('insp.connection')} onDelete={deleteSelection} />
      <Field label={t('insp.edgeLabel')}><CommitInput value={edge.label ?? ''} placeholder={t('insp.edgeLabelPh')} onCommit={(v) => patch({ label: v || undefined })} testId="edge-label" /></Field>
      <Field label={t('insp.style')}>
        <div className="dac-seg">
          {styles.map((s) => <button key={s.v} className={edge.style === s.v ? 'on' : ''} aria-pressed={edge.style === s.v} onClick={() => patch({ style: s.v })}>{s.t}</button>)}
        </div>
      </Field>
      <button className="dac-btn w-full justify-center" onClick={reverse}><ArrowLeftRight size={14} /> {t('insp.reverse')}</button>
    </div>
  );
}

function MultiInspector({ count, nodeCount }: { count: number; nodeCount: number }) {
  const t = useT();
  const items: { m: Align; icon: React.ReactNode; t: string }[] = [
    { m: 'left', icon: <AlignStartVertical size={15} />, t: t('insp.alignLeft') },
    { m: 'hcenter', icon: <AlignCenterVertical size={15} />, t: t('insp.alignCenter') },
    { m: 'right', icon: <AlignEndVertical size={15} />, t: t('insp.alignRight') },
    { m: 'top', icon: <AlignStartHorizontal size={15} />, t: t('insp.alignTop') },
    { m: 'vcenter', icon: <AlignCenterHorizontal size={15} />, t: t('insp.alignMiddle') },
    { m: 'bottom', icon: <AlignEndHorizontal size={15} />, t: t('insp.alignBottom') },
    { m: 'hdist', icon: <AlignHorizontalSpaceAround size={15} />, t: t('insp.distH') },
    { m: 'vdist', icon: <AlignVerticalSpaceAround size={15} />, t: t('insp.distV') },
  ];
  return (
    <div className="p-4">
      <Header title={t('insp.selected', { count })} onDelete={deleteSelection} />
      {nodeCount >= 2 && (
        <Field label={t('insp.arrange')}>
          <div className="grid grid-cols-4 gap-1.5">
            {items.map((i) => <button key={i.m} className="dac-btn justify-center !px-0" title={i.t} onClick={() => alignSelection(i.m)}>{i.icon}</button>)}
          </div>
        </Field>
      )}
    </div>
  );
}

function clean<T extends object>(o: T): T {
  const c = { ...o } as Record<string, unknown>;
  for (const k of Object.keys(c)) if (c[k] === undefined) delete c[k];
  return c as T;
}
