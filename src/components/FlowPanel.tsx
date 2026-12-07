import { useMemo } from 'react';
import { ArrowDown, ArrowUp, CircleDot, GitFork, Plus, Trash2, Undo2 } from 'lucide-react';
import { useStore } from '../store/diagram';
import { usePlayback } from '../store/playback';
import { addFlow, deleteFlow, setRecording, updateFlow } from '../store/actions';
import { CommitInput, Field } from './Inspector';
import { findEdge } from '../model/geometry';
import { DEFAULT_STEP_MS, type FlowStep } from '../model/types';
import { buildTimeline } from '../animation/timeline';
import { useT } from '../store/locale';

const COLORS = ['#22c55e', '#0ea5e9', '#f59e0b', '#f43f5e', '#8b5cf6', '#14b8a6', '#6366f1'];

export function FlowPanel() {
  const d = useStore((s) => s.diagram);
  const activeId = useStore((s) => s.activeFlowId);
  const recording = useStore((s) => s.recording);
  const set = useStore((s) => s.set);
  const t = useT();
  const flow = d.flows.find((f) => f.id === activeId);
  const label = (id: string) => d.nodes.find((n) => n.id === id)?.label ?? id;

  const tl = useMemo(() => (flow ? buildTimeline(d, flow) : undefined), [d, flow]);
  // Selector returns a string so the panel only re-renders when the live step changes.
  const currentKey = usePlayback((s) =>
    tl && s.time > 0 ? tl.runs.filter((r) => s.time >= r.start && s.time <= r.start + r.duration).map((r) => r.index).join(',') : '',
  );
  const current = currentKey ? currentKey.split(',').map(Number) : [];

  const patchStep = (i: number, p: Partial<FlowStep>, checkpoint: boolean | 'coalesce' = true) =>
    flow && updateFlow(flow.id, (f) => ({ ...f, steps: f.steps.map((s, j) => (j === i ? cleanStep({ ...s, ...p }) : s)) }), checkpoint);
  const move = (i: number, dir: -1 | 1) =>
    flow && updateFlow(flow.id, (f) => {
      const steps = [...f.steps];
      const j = i + dir;
      if (j < 0 || j >= steps.length) return f;
      [steps[i], steps[j]] = [steps[j], steps[i]];
      return { ...f, steps };
    });
  const remove = (i: number) => flow && updateFlow(flow.id, (f) => ({ ...f, steps: f.steps.filter((_, j) => j !== i) }));

  return (
    <div className="p-4" data-testid="flow-panel">
      <div className="mb-3 flex items-center justify-between">
        <div>
          <div className="text-[13px] font-semibold">{t('flows.title')}</div>
          <div className="text-[11px] text-[var(--muted)]">{t('flows.sub')}</div>
        </div>
        <button className="dac-btn" onClick={() => addFlow()} data-testid="add-flow"><Plus size={14} /> {t('common.new')}</button>
      </div>

      <div className="mb-4 flex flex-wrap gap-1.5">
        {d.flows.map((f) => (
          <button
            key={f.id}
            onClick={() => set({ activeFlowId: f.id, recording: false })}
            className={`flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[12px] font-medium transition ${f.id === activeId ? 'border-transparent text-white' : 'border-[var(--border)] hover:bg-[var(--hover)]'}`}
            style={f.id === activeId ? { background: f.color } : undefined}
          >
            {f.id !== activeId && <span className="h-2 w-2 rounded-full" style={{ background: f.color }} />}
            {f.name}
          </button>
        ))}
        {d.flows.length === 0 && <p className="text-[12px] text-[var(--muted)]">{t('flows.empty')}</p>}
      </div>

      {flow && (
        <>
          <Field label={t('insp.name')}><CommitInput value={flow.name} onCommit={(name) => updateFlow(flow.id, (f) => ({ ...f, name }))} /></Field>
          <Field label={t('flows.color')}>
            <div className="flex gap-2">
              {COLORS.map((c) => (
                <button key={c} onClick={() => updateFlow(flow.id, (f) => ({ ...f, color: c }))} className={`h-6 w-6 rounded-full border-2 ${flow.color === c ? 'border-[var(--text)]' : 'border-transparent'}`} style={{ background: c }} />
              ))}
            </div>
          </Field>

          <button
            onClick={() => setRecording(!recording)}
            className={`dac-btn mb-2 !h-auto min-h-[30px] w-full justify-center whitespace-normal py-1.5 text-center ${recording ? '!border-rose-400 !bg-rose-500/10 !text-rose-500' : ''}`}
            data-testid="record-steps"
          >
            <CircleDot size={14} className={`shrink-0 ${recording ? 'animate-pulse' : ''}`} />
            {recording ? t('flows.recording') : t('flows.record')}
          </button>
          {recording && (
            <p className="mb-3 text-[11px] leading-4 text-[var(--muted)]">
              {t('flows.recordHelp')}
            </p>
          )}

          <ol className="mt-3 grid gap-1.5">
            {flow.steps.map((s, i) => {
              const hasEdge = !!findEdge(d, s.from, s.to);
              const back = findEdge(d, s.from, s.to)?.reverse;
              const live = current.includes(i);
              return (
                <li key={i} className={`dac-step ${live ? 'live' : ''}`} style={live ? { borderColor: flow.color, boxShadow: `0 0 0 3px ${flow.color}22` } : undefined}>
                  <div className="flex items-start gap-1.5">
                    <span className="mt-px grid h-5 w-5 shrink-0 place-items-center rounded-full text-[10px] font-bold text-white" style={{ background: flow.color }}>{i + 1}</span>
                    <span className="min-w-0 flex-1 break-words text-[12px] leading-[18px]">
                      <b>{label(s.from)}</b> <span className="text-[var(--muted)]">{back ? '⟵ reply ⟵' : '→'}</span> <b>{label(s.to)}</b>
                      {s.parallel && <span className="ml-1 inline-flex items-center gap-0.5 rounded-full bg-[var(--accent-soft)] px-1.5 text-[10.5px] text-[var(--accent)]"><GitFork size={10} />{t('flows.sameTimeAs', { n: i })}</span>}
                    </span>
                    <button className="dac-icon-btn !h-6 !w-6 shrink-0 hover:!text-rose-500" title={t('flows.removeStep')} aria-label={t('flows.removeStep')} onClick={() => remove(i)}><Trash2 size={12} /></button>
                  </div>
                  <div className="mt-1.5 flex items-center gap-1.5 pl-6">
                    <CommitInput className="min-w-0 flex-1" value={s.label ?? ''} placeholder={t('flows.packetLabel')} onCommit={(v) => patchStep(i, { label: v || undefined })} />
                    <select className="dac-input !w-[64px] shrink-0" value={s.duration ?? DEFAULT_STEP_MS} onChange={(e) => patchStep(i, { duration: Number(e.target.value) === DEFAULT_STEP_MS ? undefined : Number(e.target.value) })} title={t('flows.travelTime')}>
                      {[400, 600, 800, 1000, 1500, 2000, 3000].map((ms) => <option key={ms} value={ms}>{ms / 1000}s</option>)}
                    </select>
                  </div>
                  <div className="mt-1.5 pl-6">
                    <CommitInput value={s.note ?? ''} placeholder={t('flows.notePh')} onCommit={(v) => patchStep(i, { note: v.trim() || undefined })} />
                  </div>
                  <div className="mt-1 flex items-center gap-0.5 pl-5">
                    <button className="dac-icon-btn !h-6 !w-6" title={t('flows.moveUp')} aria-label={t('flows.moveUp')} disabled={i === 0} onClick={() => move(i, -1)}><ArrowUp size={12} /></button>
                    <button className="dac-icon-btn !h-6 !w-6" title={t('flows.moveDown')} aria-label={t('flows.moveDown')} disabled={i === flow.steps.length - 1} onClick={() => move(i, 1)}><ArrowDown size={12} /></button>
                    <button className="dac-icon-btn !h-6 !w-6" title={t('flows.reverseStep')} aria-label={t('flows.reverseStep')} onClick={() => patchStep(i, { from: s.to, to: s.from })}><Undo2 size={12} /></button>
                    {i > 0 && (
                      <button className={`dac-icon-btn !h-6 !w-6 ${s.parallel ? '!text-[var(--accent)]' : ''}`} title={t('flows.parallel')} aria-label={t('flows.parallel')} aria-pressed={!!s.parallel} onClick={() => patchStep(i, { parallel: !s.parallel || undefined })}>
                        <GitFork size={12} />
                      </button>
                    )}
                  </div>
                  {!hasEdge && <div className="mt-1 pl-6 text-[10.5px] text-amber-600">{t('flows.noEdge')}</div>}
                </li>
              );
            })}
          </ol>
          {flow.steps.length > 0 && tl && <div className="mt-2 text-[11px] text-[var(--muted)]">{flow.steps.length} steps · {(tl.total / 1000).toFixed(1)}s</div>}
          <button className="dac-btn mt-4 w-full justify-center hover:!text-rose-500" onClick={() => deleteFlow(flow.id)}><Trash2 size={14} /> {t('flows.delete')}</button>
        </>
      )}
    </div>
  );
}

function cleanStep(s: FlowStep): FlowStep {
  const c = { ...s } as Record<string, unknown>;
  for (const k of Object.keys(c)) if (c[k] === undefined) delete c[k];
  return c as unknown as FlowStep;
}
