import { trackEvent } from '../analytics/events';
import { useRef, useState } from 'react';
import { ClipboardCopy, Loader2, Sparkles } from 'lucide-react';
import { useStore } from '../store/diagram';
import { parse } from '../dsl/parser';
import { serialize } from '../dsl/serializer';
import { autoLayout, mergeLayout, placeNew } from '../model/layout';
import { SYSTEM_PROMPT, buildRequest, extractDsl } from '../ai/prompt';
import type { Diagram } from '../model/types';
import { AiSettingsPanel, DiagramDialog, useAiSettings, type DialogResult } from './DiagramDialog';
import { useLocale, useT } from '../store/locale';
import type { MessageKey } from '../i18n';

const EXAMPLE_KEYS: MessageKey[] = ['ai.ex1', 'ai.ex2', 'ai.ex3', 'ai.ex4', 'ai.ex5'];
/** Ask the model to write the diagram text in the UI language. */
const langHint = (l: string) => (l === 'es' ? '\n\n(Write every label, step caption and comment in Spanish.)' : '');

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
  const t = useT();
  const locale = useLocale((s) => s.locale);
  const examples = EXAMPLE_KEYS.map((k) => t(k));

  const close = () => { abort.current?.abort(); set({ aiOpen: false }); };
  const currentDsl = mode === 'edit' && current.nodes.length ? serialize(current) : undefined;

  const accept = async (dsl: string, note: string) => {
    const r = parse(dsl);
    if (r.hasErrors) throw new Error(t('ai.errDiagram', { errors: r.diagnostics.filter((d) => d.severity === 'error').map((d) => d.message).join('; ') }));
    let d: Diagram;
    if (currentDsl) {
      const merged = mergeLayout(current, { ...r.diagram, id: current.id });
      d = merged.unplaced.length > 2 ? await autoLayout(merged.diagram) : placeNew(merged.diagram, merged.unplaced);
    } else d = await autoLayout(r.diagram);
    setResult({ diagram: d, note });
  };

  const run = async () => {
    setError(null); setResult(null);
    if (!instruction.trim()) { setError(t('ai.errDescribe')); trackEvent('ai_generation_failed', { method: 'api', error_type: 'empty_prompt' }); return; }
    if (!ai.configured) { setShowSettings(true); setError(t('ai.errKey')); trackEvent('ai_generation_failed', { method: 'api', error_type: 'no_key' }); return; }
    trackEvent('ai_generation_started', { method: 'api', mode: currentDsl ? 'edit' : 'create' });
    const started = performance.now();
    setBusy(true);
    abort.current = new AbortController();
    try {
      const res = await fetch('/api/ai/generate', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ ...ai.body(), instruction: instruction + langHint(locale), currentDsl }),
        signal: abort.current.signal,
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error ?? t('ai.errRequest', { status: res.status }));
      await accept(json.dsl, json.rounds > 1 ? t('ai.fixedRounds', { n: json.rounds }) : '');
      trackEvent('ai_generation_completed', { method: 'api', rounds: json.rounds, duration_ms: Math.round(performance.now() - started) });
    } catch (e) {
      const aborted = (e as Error).name === 'AbortError';
      trackEvent('ai_generation_failed', { method: 'api', error_type: aborted ? 'cancelled' : 'request_or_invalid' });
      if (!aborted) setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const copyPrompt = async () => {
    const req = buildRequest({ instruction: (instruction || 'Create a clear architecture diagram.') + langHint(locale), currentDsl });
    await navigator.clipboard.writeText(`${SYSTEM_PROMPT}\n\n---\n\n${req}`);
    setManual(true);
    trackEvent('ai_prompt_copied', { mode: currentDsl ? 'edit' : 'create' });
    toast(t('ai.promptCopied'), 'success');
  };

  const usePasted = async () => {
    setError(null);
    trackEvent('ai_generation_started', { method: 'paste' });
    try { await accept(extractDsl(pasted), t('ai.fromPaste')); trackEvent('ai_generation_completed', { method: 'paste' }); } catch (e) { setError((e as Error).message); trackEvent('ai_generation_failed', { method: 'paste', error_type: 'invalid' }); }
  };

  const apply = () => {
    if (!result) return;
    trackEvent('ai_result_applied', { mode: currentDsl ? 'edit' : 'create' });
    if (!currentDsl) trackEvent('diagram_created', { source: 'ai' });
    const s = useStore.getState();
    if (currentDsl) s.update(() => result.diagram, { origin: 'load', checkpoint: true });
    else s.load(result.diagram);
    s.set({ aiOpen: false, activeFlowId: result.diagram.flows[0]?.id });
    toast(currentDsl ? t('ai.updated') : t('ai.created'), 'success');
  };

  return (
    <DiagramDialog
      testId="ai-dialog"
      title={t('ai.title')}
      subtitle={t('ai.sub')}
      icon={<Sparkles size={16} />}
      iconBg="linear-gradient(135deg,#d97757,#a855f7)"
      onClose={close}
      error={error}
      busy={busy}
      busyText={t('ai.busy')}
      idleText={t('ai.idle')}
      result={result}
      applyLabel={currentDsl ? t('ai.apply') : t('ai.open')}
      onApply={apply}
      actions={
        <>
          <button className="dac-btn dac-btn-primary" onClick={run} disabled={busy} data-testid="ai-run">
            {busy ? <Loader2 size={14} className="animate-spin" /> : <Sparkles size={14} />}
            {busy ? t('ai.thinking') : currentDsl ? t('ai.applyChange') : t('ai.generate')}
          </button>
          {busy
            ? <button className="dac-btn" onClick={() => abort.current?.abort()}>{t('common.cancel')}</button>
            : <button className="dac-btn" onClick={copyPrompt} title={t('ai.copyPromptTitle')}><ClipboardCopy size={14} /> {t('ai.copyPrompt')}</button>}
          <span className="ml-auto hidden text-[11px] text-[var(--muted)] sm:inline">Ctrl+Enter</span>
        </>
      }
    >
      {current.nodes.length > 0 && (
        <div className="dac-seg">
          <button className={mode === 'new' ? 'on' : ''} aria-pressed={mode === 'new'} onClick={() => setMode('new')}>{t('ai.modeNew')}</button>
          <button className={mode === 'edit' ? 'on' : ''} aria-pressed={mode === 'edit'} onClick={() => setMode('edit')} data-testid="ai-mode-edit">{t('ai.modeEdit')}</button>
        </div>
      )}
      <textarea
        className="dac-input !h-28 w-full resize-none !py-2 leading-5"
        placeholder={currentDsl ? t('ai.phEdit') : t('ai.phNew')}
        value={instruction}
        onChange={(e) => setInstruction(e.target.value)}
        onKeyDown={(e) => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) run(); }}
        aria-label={t('ai.promptLabel')}
        data-testid="ai-prompt"
        autoFocus
      />
      {!currentDsl && (
        <div className="flex flex-wrap gap-1.5">
          {examples.map((x) => <button key={x} className="rounded-full border border-[var(--border)] px-2.5 py-1 text-[11px] text-[var(--muted)] hover:bg-[var(--hover)] hover:text-[var(--text)]" onClick={() => setInstruction(x)}>{x.length > 44 ? `${x.slice(0, 42)}…` : x}</button>)}
        </div>
      )}
      {manual && (
        <div className="space-y-2 rounded-xl border border-dashed border-[var(--border)] p-2.5">
          <div className="text-[11.5px] text-[var(--muted)]">{t('ai.pasteLabel')}</div>
          <textarea className="dac-input !h-20 w-full resize-none !py-1.5 font-mono text-[11px]" value={pasted} onChange={(e) => setPasted(e.target.value)} data-testid="ai-paste" />
          <button className="dac-btn" onClick={usePasted} disabled={!pasted.trim()}>{t('ai.pasteBtn')}</button>
        </div>
      )}
      <AiSettingsPanel ai={ai} open={showSettings} onToggle={() => setShowSettings((v) => !v)} />
    </DiagramDialog>
  );
}
