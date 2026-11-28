import { useRef, useState } from 'react';
import { ClipboardCopy, Loader2, Sparkles } from 'lucide-react';
import { useStore } from '../store/diagram';
import { parse } from '../dsl/parser';
import { serialize } from '../dsl/serializer';
import { autoLayout, mergeLayout, placeNew } from '../model/layout';
import { SYSTEM_PROMPT, buildRequest, extractDsl } from '../ai/prompt';
import type { Diagram } from '../model/types';
import { AiSettingsPanel, DiagramDialog, useAiSettings, type DialogResult } from './DiagramDialog';

const EXAMPLES = [
  'Ride-sharing app: riders, drivers, matching service, live location over WebSockets, payments',
  'RAG chatbot: upload documents, embed them into a vector DB, answer questions with an LLM',
  'Singleton and Factory design patterns',
  'JWT login with refresh tokens',
  'Online multiplayer game backend with matchmaking and leaderboards',
];

export function AiDialog() {
  const open = useStore((s) => s.aiOpen);
  if (!open) return null;
  return <AiDialogBody />;
}

function AiDialogBody() {
  const set = useStore((s) => s.set);
  const toast = useStore((s) => s.toast);
  const current = useStore((s) => s.diagram);
  const ai = useAiSettings();
  const [mode, setMode] = useState<'new' | 'edit'>(current.nodes.length ? 'edit' : 'new');
  const [instruction, setInstruction] = useState('');
  const [showSettings, setShowSettings] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<DialogResult | null>(null);
  const [manual, setManual] = useState(false);
  const [pasted, setPasted] = useState('');
  const abort = useRef<AbortController | null>(null);

  const close = () => { abort.current?.abort(); set({ aiOpen: false }); };
  const currentDsl = mode === 'edit' && current.nodes.length ? serialize(current) : undefined;

  const accept = async (dsl: string, note: string) => {
    const r = parse(dsl);
    if (r.hasErrors) throw new Error(`The diagram has errors: ${r.diagnostics.filter((d) => d.severity === 'error').map((d) => d.message).join('; ')}`);
    let d: Diagram;
    if (currentDsl) {
      const merged = mergeLayout(current, { ...r.diagram, id: current.id });
      d = merged.unplaced.length > 2 ? await autoLayout(merged.diagram) : placeNew(merged.diagram, merged.unplaced);
    } else d = await autoLayout(r.diagram);
    setResult({ diagram: d, note });
  };

  const run = async () => {
    setError(null); setResult(null);
    if (!instruction.trim()) { setError('Describe the diagram you want.'); return; }
    if (!ai.configured) { setShowSettings(true); setError('Add an API key below, or use "Copy prompt" to use Claude.ai or any chat app.'); return; }
    setBusy(true);
    abort.current = new AbortController();
    try {
      const res = await fetch('/api/ai/generate', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ ...ai.body(), instruction, currentDsl }),
        signal: abort.current.signal,
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error ?? `Request failed (${res.status})`);
      await accept(json.dsl, json.rounds > 1 ? `Fixed after ${json.rounds} rounds.` : '');
    } catch (e) {
      if ((e as Error).name !== 'AbortError') setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const copyPrompt = async () => {
    const req = buildRequest({ instruction: instruction || 'Create a clear architecture diagram.', currentDsl });
    await navigator.clipboard.writeText(`${SYSTEM_PROMPT}\n\n---\n\n${req}`);
    setManual(true);
    toast('Prompt copied: paste it into Claude.ai (or any AI chat), then paste the reply here', 'success');
  };

  const usePasted = async () => {
    setError(null);
    try { await accept(extractDsl(pasted), 'From a pasted AI reply.'); } catch (e) { setError((e as Error).message); }
  };

  const apply = () => {
    if (!result) return;
    const s = useStore.getState();
    if (currentDsl) s.update(() => result.diagram, { origin: 'load', checkpoint: true });
    else s.load(result.diagram);
    s.set({ aiOpen: false, activeFlowId: result.diagram.flows[0]?.id });
    toast(currentDsl ? 'Diagram updated (Ctrl+Z to undo)' : 'Diagram created', 'success');
  };

  return (
    <DiagramDialog
      testId="ai-dialog"
      title="Create with AI"
      subtitle="Describe a system. Claude (or another model) writes the diagram and its flows."
      icon={<Sparkles size={16} />}
      iconBg="linear-gradient(135deg,#d97757,#a855f7)"
      onClose={close}
      error={error}
      busy={busy}
      busyText="Designing your diagram and checking it with the parser…"
      idleText="The preview appears here before anything changes on your canvas."
      result={result}
      applyLabel={currentDsl ? 'Apply to canvas' : 'Open diagram'}
      onApply={apply}
      actions={
        <>
          <button className="dac-btn dac-btn-primary" onClick={run} disabled={busy} data-testid="ai-run">
            {busy ? <Loader2 size={14} className="animate-spin" /> : <Sparkles size={14} />}
            {busy ? 'Thinking…' : currentDsl ? 'Apply change' : 'Generate'}
          </button>
          {busy
            ? <button className="dac-btn" onClick={() => abort.current?.abort()}>Cancel</button>
            : <button className="dac-btn" onClick={copyPrompt} title="No API key? Copy the full prompt and paste it into Claude.ai or any AI chat"><ClipboardCopy size={14} /> Copy prompt</button>}
          <span className="ml-auto hidden text-[11px] text-[var(--muted)] sm:inline">Ctrl+Enter</span>
        </>
      }
    >
      {current.nodes.length > 0 && (
        <div className="dac-seg">
          <button className={mode === 'new' ? 'on' : ''} onClick={() => setMode('new')}>New diagram</button>
          <button className={mode === 'edit' ? 'on' : ''} onClick={() => setMode('edit')} data-testid="ai-mode-edit">Change current</button>
        </div>
      )}
      <textarea
        className="dac-input !h-28 w-full resize-none !py-2 leading-5"
        placeholder={currentDsl ? 'e.g. "Add a Redis cache in front of the database and a flow for a cache miss"' : 'e.g. "Netflix-style video streaming with CDN, transcoding and recommendations"'}
        value={instruction}
        onChange={(e) => setInstruction(e.target.value)}
        onKeyDown={(e) => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) run(); }}
        data-testid="ai-prompt"
        autoFocus
      />
      {!currentDsl && (
        <div className="flex flex-wrap gap-1.5">
          {EXAMPLES.map((x) => <button key={x} className="rounded-full border border-[var(--border)] px-2.5 py-1 text-[11px] text-[var(--muted)] hover:bg-[var(--hover)] hover:text-[var(--text)]" onClick={() => setInstruction(x)}>{x.length > 44 ? `${x.slice(0, 42)}…` : x}</button>)}
        </div>
      )}
      {manual && (
        <div className="space-y-2 rounded-xl border border-dashed border-[var(--border)] p-2.5">
          <div className="text-[11.5px] text-[var(--muted)]">Paste the AI's reply (the code block is enough):</div>
          <textarea className="dac-input !h-20 w-full resize-none !py-1.5 font-mono text-[11px]" value={pasted} onChange={(e) => setPasted(e.target.value)} data-testid="ai-paste" />
          <button className="dac-btn" onClick={usePasted} disabled={!pasted.trim()}>Preview pasted diagram</button>
        </div>
      )}
      <AiSettingsPanel ai={ai} open={showSettings} onToggle={() => setShowSettings((v) => !v)} />
    </DiagramDialog>
  );
}
