import { useMemo } from 'react';
import { ArrowDown, ArrowUp, CircleDot, GitFork, Plus, Trash2, Undo2 } from 'lucide-react';
import { useStore } from '../store/diagram';
import { usePlayback } from '../store/playback';
import { addFlow, deleteFlow, updateFlow } from '../store/actions';
import { CommitInput, Field } from './Inspector';
import { findEdge } from '../model/geometry';
import { DEFAULT_STEP_MS, type FlowStep } from '../model/types';
import { buildTimeline } from '../animation/timeline';

const COLORS = ['#22c55e', '#0ea5e9', '#f59e0b', '#f43f5e', '#8b5cf6', '#14b8a6', '#6366f1'];

export function FlowPanel() {
  const d = useStore((s) => s.diagram);
  const activeId = useStore((s) => s.activeFlowId);
  const recording = useStore((s) => s.recording);
  const set = useStore((s) => s.set);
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
          <div className="text-[13px] font-semibold">Data flows</div>
          <div className="text-[11px] text-[var(--muted)]">Scripts that animate requests through the system</div>
        </div>
        <button className="dac-btn" onClick={() => addFlow()} data-testid="add-flow"><Plus size={14} /> New</button>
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
        {d.flows.length === 0 && <p className="text-[12px] text-[var(--muted)]">No flows yet. Create one, then click edges on the canvas in the order data travels.</p>}
      </div>

      {flow && (
        <>
          <Field label="Name"><CommitInput value={flow.name} onCommit={(name) => updateFlow(flow.id, (f) => ({ ...f, name }))} /></Field>
          <Field label="Colour">
            <div className="flex gap-2">
              {COLORS.map((c) => (
                <button key={c} onClick={() => updateFlow(flow.id, (f) => ({ ...f, color: c }))} className={`h-6 w-6 rounded-full border-2 ${flow.color === c ? 'border-[var(--text)]' : 'border-transparent'}`} style={{ background: c }} />
              ))}
            </div>
          </Field>

          <button
            onClick={() => set({ recording: !recording })}
            className={`dac-btn mb-2 w-full justify-center ${recording ? '!border-rose-400 !bg-rose-500/10 !text-rose-500' : ''}`}
            data-testid="record-steps"
          >
            <CircleDot size={14} className={recording ? 'animate-pulse' : ''} />
            {recording ? 'Recording — click edges on the canvas' : 'Record steps by clicking edges'}
          </button>
          {recording && (
            <p className="mb-3 text-[11px] leading-4 text-[var(--muted)]">
              Click = request along the arrow · <kbd>Shift</kbd>+click = response (backwards) · <kbd>Alt</kbd>+click = parallel with previous
            </p>
          )}

          <ol className="mt-3 grid gap-1.5">
            {flow.steps.map((s, i) => {
              const hasEdge = !!findEdge(d, s.from, s.to);
              const back = findEdge(d, s.from, s.to)?.reverse;
              const live = current.includes(i);
              return (
                <li key={i} className={`dac-step ${live ? 'live' : ''}`} style={live ? { borderColor: flow.color, boxShadow: `0 0 0 3px ${flow.color}22` } : undefined}>
                  <div className="flex items-center gap-1.5">
                    <span className="grid h-5 w-5 shrink-0 place-items-center rounded-full text-[10px] font-bold text-white" style={{ background: flow.color }}>{i + 1}</span>
                    {s.parallel && <GitFork size={12} className="text-[var(--muted)]" />}
                    <span className="min-w-0 flex-1 truncate text-[12px]">
                      <b>{label(s.from)}</b> <span className="text-[var(--muted)]">{back ? '⟵ reply ⟵' : '→'}</span> <b>{label(s.to)}</b>
                    </span>
                    <button className="dac-icon-btn" title="Move up" onClick={() => move(i, -1)}><ArrowUp size={12} /></button>
                    <button className="dac-icon-btn" title="Move down" onClick={() => move(i, 1)}><ArrowDown size={12} /></button>
                    <button className="dac-icon-btn" title="Reverse (request ⇄ response)" onClick={() => patchStep(i, { from: s.to, to: s.from })}><Undo2 size={12} /></button>
                    <button className="dac-icon-btn hover:!text-rose-500" title="Remove step" onClick={() => remove(i)}><Trash2 size={12} /></button>
                  </div>
                  <div className="mt-1.5 flex items-center gap-1.5 pl-6">
                    <CommitInput value={s.label ?? ''} placeholder="packet label" onCommit={(v) => patchStep(i, { label: v || undefined })} />
                    <select className="dac-input !w-[78px]" value={s.duration ?? DEFAULT_STEP_MS} onChange={(e) => patchStep(i, { duration: Number(e.target.value) === DEFAULT_STEP_MS ? undefined : Number(e.target.value) })} title="Travel time">
                      {[400, 600, 800, 1000, 1500, 2000, 3000].map((ms) => <option key={ms} value={ms}>{ms / 1000}s</option>)}
                    </select>
                    {i > 0 && (
                      <button className={`dac-icon-btn ${s.parallel ? '!text-[var(--accent)]' : ''}`} title="Run in parallel with previous step" onClick={() => patchStep(i, { parallel: !s.parallel || undefined })}>
                        <GitFork size={13} />
                      </button>
                    )}
                  </div>
                  <div className="mt-1.5 pl-6">
                    <CommitInput value={s.note ?? ''} placeholder="caption: explain this step in plain words" onCommit={(v) => patchStep(i, { note: v.trim() || undefined })} />
                  </div>
                  {!hasEdge && <div className="mt-1 pl-6 text-[10.5px] text-amber-600">No edge between these nodes — packet flies straight.</div>}
                </li>
              );
            })}
          </ol>
          {flow.steps.length > 0 && tl && <div className="mt-2 text-[11px] text-[var(--muted)]">{flow.steps.length} steps · {(tl.total / 1000).toFixed(1)}s</div>}
          <button className="dac-btn mt-4 w-full justify-center hover:!text-rose-500" onClick={() => deleteFlow(flow.id)}><Trash2 size={14} /> Delete flow</button>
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
