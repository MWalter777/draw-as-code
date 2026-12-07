import { useMemo } from 'react';
import { ArrowDown, ArrowLeftRight, ArrowUp, CircleDot, Merge, Plus, Split, Trash2 } from 'lucide-react';
import { useStore } from '../store/diagram';
import { usePlayback } from '../store/playback';
import { addFlow, addFlowStep, addParallelStep, deleteFlow, setRecording, updateFlow } from '../store/actions';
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
  const nodeOptions = useMemo(() => [...d.nodes].sort((a, b) => a.label.localeCompare(b.label)), [d.nodes]);

  const tl = useMemo(() => (flow ? buildTimeline(d, flow) : undefined), [d, flow]);
  // Selector returns a string so the panel only re-renders when the live step changes.
  const currentKey = usePlayback((s) =>
    tl && s.time > 0 ? tl.runs.filter((r) => s.time >= r.start && s.time <= r.start + r.duration).map((r) => r.index).join(',') : '',
  );
  const current = currentKey ? currentKey.split(',').map(Number) : [];
  // Steps that play together form a "moment": a step marked parallel joins the one before it.
  const moments = useMemo(() => {
    const out: number[][] = [];
    flow?.steps.forEach((s, i) => { if (i > 0 && s.parallel) out[out.length - 1].push(i); else out.push([i]); });
    return out;
  }, [flow]);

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

  const renderStep = (i: number, inGroup: boolean) => {
    if (!flow) return null;
    const s = flow.steps[i];
    const found = findEdge(d, s.from, s.to);
    const live = current.includes(i);
    return (
      <div key={i} className={`dac-step ${live ? 'live' : ''}`} style={live ? { borderColor: flow.color, boxShadow: `0 0 0 3px ${flow.color}22` } : undefined} data-testid={`step-${i}`}>
        <div className="flex items-start gap-1">
          <div className="grid min-w-0 flex-1 gap-1">
            <NodeSelect label={t('flows.from')} value={s.from} options={nodeOptions} testId={`step-${i}-from`} onChange={(v) => patchStep(i, { from: v })} />
            <NodeSelect label={t('flows.to')} value={s.to} options={nodeOptions} testId={`step-${i}-to`} onChange={(v) => patchStep(i, { to: v })} />
          </div>
          <div className="flex shrink-0 flex-col gap-1">
            <button className="dac-icon-btn !h-[30px] !w-7 hover:!text-rose-500" title={t('flows.removeStep')} aria-label={t('flows.removeStep')} onClick={() => remove(i)}><Trash2 size={13} /></button>
            <button className="dac-icon-btn !h-[30px] !w-7" title={t('flows.swap')} aria-label={t('flows.swap')} onClick={() => patchStep(i, { from: s.to, to: s.from })}><ArrowLeftRight size={13} /></button>
          </div>
        </div>
        {found?.reverse && <div className="mt-1 text-[10.5px] text-[var(--muted)]">{t('flows.isReply')}</div>}
        <div className="mt-1.5 flex items-center gap-1.5">
          <CommitInput className="min-w-0 flex-1" value={s.label ?? ''} placeholder={t('flows.packetLabel')} onCommit={(v) => patchStep(i, { label: v || undefined })} />
        </div>
        <div className="mt-1.5 grid grid-cols-2 gap-1.5">
          <label className="grid gap-0.5 text-[10.5px] font-medium text-[var(--muted)]">
            {t('flows.leaves')}
            <select className="dac-input" value={s.delay ?? 0} onChange={(e) => patchStep(i, { delay: Number(e.target.value) || undefined })} title={t('flows.delayTip')} data-testid={`step-${i}-delay`}>
              {[0, 250, 500, 1000, 1500, 2000].map((ms) => <option key={ms} value={ms}>{ms ? t('flows.leavesAfter', { s: ms / 1000 }) : t('flows.leavesNow')}</option>)}
            </select>
          </label>
          <label className="grid gap-0.5 text-[10.5px] font-medium text-[var(--muted)]">
            {t('flows.travelTime')}
            <select className="dac-input" value={s.duration ?? DEFAULT_STEP_MS} onChange={(e) => patchStep(i, { duration: Number(e.target.value) === DEFAULT_STEP_MS ? undefined : Number(e.target.value) })} data-testid={`step-${i}-duration`}>
              {[400, 600, 800, 1000, 1500, 2000, 3000, 5000].map((ms) => <option key={ms} value={ms}>{ms / 1000}s</option>)}
            </select>
          </label>
        </div>
        <div className="mt-1.5">
          <CommitInput value={s.note ?? ''} placeholder={t('flows.notePh')} onCommit={(v) => patchStep(i, { note: v.trim() || undefined })} />
        </div>
        <div className="mt-1 flex items-center gap-0.5">
          {inGroup ? (
            <button className="dac-link-btn" title={t('flows.splitTip')} onClick={() => patchStep(i, { parallel: undefined })} data-testid={`split-${i}`}>
              <Split size={12} /> {t('flows.split')}
            </button>
          ) : <span />}
          <span className="flex-1" />
          <button className="dac-icon-btn !h-6 !w-6" title={t('flows.moveUp')} aria-label={t('flows.moveUp')} disabled={i === 0} onClick={() => move(i, -1)}><ArrowUp size={12} /></button>
          <button className="dac-icon-btn !h-6 !w-6" title={t('flows.moveDown')} aria-label={t('flows.moveDown')} disabled={i === flow.steps.length - 1} onClick={() => move(i, 1)}><ArrowDown size={12} /></button>
        </div>
        {!found && <div className="mt-1 text-[10.5px] text-amber-600">{t('flows.noEdge')}</div>}
      </div>
    );
  };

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

          <ol className="mt-3 grid gap-1" data-testid="moments">
            {moments.map((idx, k) => (
              <li key={idx[0]} className="grid gap-1">
                {k > 0 && <div className="dac-then" aria-hidden>{t('flows.then')}</div>}
                <div className="dac-moment" style={{ ['--c' as string]: flow.color }} data-testid={`moment-${k}`}>
                  <div className="mb-1.5 flex items-center gap-1.5">
                    <span className="grid h-5 min-w-5 shrink-0 place-items-center rounded-full px-1 text-[10px] font-bold text-white" style={{ background: flow.color }}>{k + 1}</span>
                    <span className="text-[12px] font-semibold">{t('flows.moment', { n: k + 1 })}</span>
                    {idx.length > 1 && <span className="truncate text-[11px] text-[var(--muted)]">· {t('flows.momentCount', { n: idx.length })}</span>}
                    {k > 0 && (
                      <button className="dac-link-btn ml-auto" title={t('flows.joinTip', { n: k })} onClick={() => patchStep(idx[0], { parallel: true })} data-testid={`join-${k}`}>
                        <Merge size={12} /> {t('flows.join', { n: k })}
                      </button>
                    )}
                  </div>
                  <div className="grid gap-1.5">
                    {idx.map((i, j) => renderStep(i, j > 0))}
                  </div>
                  <button className="dac-add-same" onClick={() => addParallelStep(flow.id, idx[idx.length - 1])} data-testid={`also-${k}`}>
                    <Plus size={13} /> {t('flows.alsoSameTime')}
                  </button>
                </div>
              </li>
            ))}
          </ol>
          <button className="dac-btn mt-2 w-full justify-center" onClick={() => addFlowStep(flow.id)} data-testid="add-step"><Plus size={14} /> {t('flows.addMoment')}</button>
          {flow.steps.length > 0 && tl && <div className="mt-2 text-[11px] text-[var(--muted)]">{t('flows.summary', { m: moments.length, n: flow.steps.length, s: (tl.total / 1000).toFixed(1) })}</div>}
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

/** "From" / "To" picker on a step card: any node of the diagram, sorted by name. */
function NodeSelect({ label, value, options, onChange, testId }: { label: string; value: string; options: { id: string; label: string }[]; onChange: (v: string) => void; testId: string }) {
  return (
    <label className="flex min-w-0 items-center gap-1.5">
      <span className="w-[42px] shrink-0 text-[10.5px] font-medium uppercase tracking-wide text-[var(--muted)]">{label}</span>
      <select className="dac-input min-w-0 flex-1 font-semibold" value={value} onChange={(e) => onChange(e.target.value)} data-testid={testId}>
        {!options.some((o) => o.id === value) && <option value={value}>{value}</option>}
        {options.map((o) => <option key={o.id} value={o.id}>{o.label}</option>)}
      </select>
    </label>
  );
}
