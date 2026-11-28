import { useEffect, useMemo, useRef, useState } from 'react';
import { Search } from 'lucide-react';
import { useReactFlow } from '@xyflow/react';
import { useStore } from '../store/diagram';
import { addFlow, addNode, runAutoLayout } from '../store/actions';
import { SHAPES } from '../library/shapes';
import { TEMPLATES } from '../library/templates';
import { loadTemplate } from '../library/load';
import { toggleFollow, togglePlay } from './PlaybackBar';
import { startTour } from './Tour';
import { emptyDiagram, uid } from '../model/types';

interface Cmd { id: string; title: string; hint?: string; run: () => void }

export function CommandPalette() {
  const open = useStore((s) => s.paletteOpen);
  const set = useStore((s) => s.set);
  const [q, setQ] = useState('');
  const [idx, setIdx] = useState(0);
  const input = useRef<HTMLInputElement>(null);
  const rf = useReactFlow();

  const cmds = useMemo<Cmd[]>(() => {
    const s = () => useStore.getState();
    const center = () => {
      const r = document.querySelector('.react-flow')?.getBoundingClientRect();
      return rf.screenToFlowPosition({ x: (r?.left ?? 0) + (r?.width ?? 800) / 2, y: (r?.top ?? 0) + (r?.height ?? 600) / 2 });
    };
    return [
      { id: 'tour', title: 'Start guided tour', run: startTour },
      { id: 'play', title: 'Play / pause flow', hint: 'Space', run: togglePlay },
      { id: 'ai', title: 'Create with AI…', hint: 'Ctrl+I', run: () => s().set({ aiOpen: true }) },
      { id: 'repo', title: 'Diagram from a GitHub repo…', run: () => s().set({ repoOpen: true }) },
      { id: 'follow', title: 'Follow the flow (camera on/off)', hint: 'C', run: () => toggleFollow(() => rf.fitView({ padding: 0.15, duration: 600, maxZoom: 1.2 })) },
      { id: 'export', title: 'Export…', hint: 'Ctrl+E', run: () => s().set({ exportOpen: true }) },
      { id: 'layout', title: 'Auto-layout diagram', run: () => runAutoLayout() },
      { id: 'fit', title: 'Fit to screen', hint: 'F', run: () => rf.fitView({ padding: 0.15, duration: 400 }) },
      { id: 'code', title: 'Toggle code panel', hint: 'Ctrl+/', run: () => s().set({ codeOpen: !s().codeOpen }) },
      { id: 'theme', title: 'Toggle dark mode', run: () => s().set({ theme: s().theme === 'dark' ? 'light' : 'dark' }) },
      { id: 'flow', title: 'New data flow', run: () => addFlow() },
      { id: 'new', title: 'New blank diagram', run: () => s().load(emptyDiagram()) },
      { id: 'ambient', title: 'Toggle live traffic effect', run: () => s().set({ ambient: !s().ambient }) },
      ...TEMPLATES.map((t) => ({
        id: `tpl-${t.id}`, title: `Template: ${t.name}`, run: async () => {
          const d = await loadTemplate(t.id); d.id = uid(); s().load(d);
        },
      })),
      ...SHAPES.map((sh) => ({ id: `add-${sh.kind}`, title: `Add ${sh.title}`, hint: sh.kind, run: () => addNode(sh.kind, center()) })),
    ];
  }, [rf]);

  const results = useMemo(() => {
    const words = q.toLowerCase().split(/\s+/).filter(Boolean);
    return cmds.filter((c) => words.every((w) => `${c.title} ${c.hint ?? ''}`.toLowerCase().includes(w))).slice(0, 12);
  }, [q, cmds]);

  useEffect(() => { if (open) { setQ(''); setIdx(0); setTimeout(() => input.current?.focus(), 10); } }, [open]);
  useEffect(() => setIdx(0), [q]);

  if (!open) return null;
  const run = (c?: Cmd) => { if (!c) return; set({ paletteOpen: false }); c.run(); };

  return (
    <div className="dac-modal-backdrop !items-start pt-[14vh]" onMouseDown={(e) => e.target === e.currentTarget && set({ paletteOpen: false })}>
      <div className="dac-modal w-[560px] max-w-[92vw] overflow-hidden" role="dialog" aria-label="Command palette">
        <div className="flex items-center gap-2 border-b border-[var(--border)] px-4 py-3">
          <Search size={16} className="text-[var(--muted)]" />
          <input
            ref={input}
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Type a command, template or shape…"
            className="w-full bg-transparent text-[14px] outline-none placeholder:text-[var(--muted)]"
            onKeyDown={(e) => {
              if (e.key === 'ArrowDown') { e.preventDefault(); setIdx((i) => Math.min(i + 1, results.length - 1)); }
              if (e.key === 'ArrowUp') { e.preventDefault(); setIdx((i) => Math.max(i - 1, 0)); }
              if (e.key === 'Enter') run(results[idx]);
              if (e.key === 'Escape') set({ paletteOpen: false });
            }}
          />
        </div>
        <ul className="max-h-[360px] overflow-y-auto p-1.5">
          {results.map((c, i) => (
            <li key={c.id}>
              <button
                onMouseEnter={() => setIdx(i)}
                onClick={() => run(c)}
                className={`flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-[13px] ${i === idx ? 'bg-[var(--accent-soft)] text-[var(--accent)]' : ''}`}
              >
                <span>{c.title}</span>
                {c.hint && <kbd className="text-[11px] text-[var(--muted)]">{c.hint}</kbd>}
              </button>
            </li>
          ))}
          {results.length === 0 && <li className="px-3 py-6 text-center text-[13px] text-[var(--muted)]">No matches</li>}
        </ul>
      </div>
    </div>
  );
}
