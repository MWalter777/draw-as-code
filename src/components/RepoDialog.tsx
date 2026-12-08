import { trackEvent } from '../analytics/events';
import { useRef, useState } from 'react';
import { Github, Loader2, ScanSearch, Sparkles } from 'lucide-react';
import { useStore } from '../store/diagram';
import { parse } from '../dsl/parser';
import { autoLayout } from '../model/layout';
import { AiSettingsPanel, DiagramDialog, useAiSettings, type DialogResult } from './DiagramDialog';
import { useLocale, useT } from '../store/locale';

export function RepoDialog() {
  const open = useStore((s) => s.repoOpen);
  if (!open) return null;
  return <RepoDialogBody />;
}

function RepoDialogBody() {
  const set = useStore((s) => s.set);
  const toast = useStore((s) => s.toast);
  const ai = useAiSettings();
  const [repo, setRepo] = useState('');
  const t = useT();
  const locale = useLocale((s) => s.locale);
  const [useAi, setUseAi] = useState(false);
  const [focus, setFocus] = useState('');
  const [showSettings, setShowSettings] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<DialogResult | null>(null);
  const abort = useRef<AbortController | null>(null);

  const close = () => { abort.current?.abort(); set({ repoOpen: false }); };

  const run = async () => {
    setError(null); setResult(null);
    if (!repo.trim()) { setError(t('repo.errUrl')); return; }
    if (useAi && !ai.configured) { setShowSettings(true); setError(t('repo.errKey')); return; }
    trackEvent('repo_import_started', { use_ai: useAi });
    setBusy(true);
    abort.current = new AbortController();
    try {
      const res = await fetch('/api/ai/repo', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(useAi ? { ...ai.body(), repo, instruction: (focus || '') + (locale === 'es' ? ' (Write every label, step caption and comment in Spanish.)' : '') || undefined, mode: 'ai' } : { repo, mode: 'heuristic' }),
        signal: abort.current.signal,
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error ?? t('ai.errRequest', { status: res.status }));
      const r = parse(json.dsl);
      if (r.hasErrors) throw new Error(t('repo.errDiagram'));
      const where = `${json.branch}${json.subdir ? ` / ${json.subdir}` : ''}`;
      const note = (json.source === 'heuristic'
        ? t('repo.noteQuick', { n: json.files.length, where })
        : json.rounds > 1 ? t('repo.noteRounds', { n: json.files.length, where, rounds: json.rounds }) : t('repo.noteAi', { n: json.files.length, where }))
        + (json.truncated ? ' ' + t('repo.truncated') : '');
      setResult({ diagram: await autoLayout(r.diagram), note });
      trackEvent('repo_import_completed', { use_ai: useAi, method: json.source, node_count: r.diagram.nodes.length > 50 ? '51+' : String(r.diagram.nodes.length) });
    } catch (e) {
      const aborted = (e as Error).name === 'AbortError';
      trackEvent('repo_import_failed', { use_ai: useAi, error_type: aborted ? 'cancelled' : 'error' });
      if (!aborted) setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const apply = () => {
    if (!result) return;
    const s = useStore.getState();
    s.load(result.diagram);
    s.set({ repoOpen: false, activeFlowId: result.diagram.flows[0]?.id });
    toast(t('repo.created'), 'success');
  };

  return (
    <DiagramDialog
      testId="repo-dialog"
      title={t('repo.title')}
      subtitle={t('repo.sub')}
      icon={<Github size={16} />}
      iconBg="linear-gradient(135deg,#334155,#0f172a)"
      onClose={close}
      error={error}
      busy={busy}
      busyText={useAi ? t('repo.busyAi') : t('repo.busy')}
      idleText={t('ai.idle')}
      result={result}
      applyLabel={t('ai.open')}
      onApply={apply}
      actions={
        <>
          <button className="dac-btn dac-btn-primary" onClick={run} disabled={busy} data-testid="repo-run">
            {busy ? <Loader2 size={14} className="animate-spin" /> : useAi ? <Sparkles size={14} /> : <ScanSearch size={14} />}
            {busy ? t('repo.reading') : t('repo.analyse')}
          </button>
          {busy && <button className="dac-btn" onClick={() => abort.current?.abort()}>{t('common.cancel')}</button>}
        </>
      }
    >
      <input
        className="dac-input w-full"
        placeholder={t('repo.urlPh')}
        value={repo}
        onChange={(e) => setRepo(e.target.value)}
        onKeyDown={(e) => e.key === 'Enter' && run()}
        aria-label={t('repo.urlLabel')}
        data-testid="repo-url"
        autoFocus
      />

      <div className="grid grid-cols-2 gap-2">
        <button className={`dac-format ${!useAi ? 'on' : ''}`} onClick={() => setUseAi(false)} data-testid="repo-mode-quick">
          <ScanSearch size={16} />
          <span className="text-left"><span className="block text-[12.5px] font-semibold leading-4">{t('repo.quick')}</span><span className="block text-[10.5px] leading-4 text-[var(--muted)]">{t('repo.quickSub')}</span></span>
        </button>
        <button className={`dac-format ${useAi ? 'on' : ''}`} onClick={() => setUseAi(true)} data-testid="repo-mode-ai">
          <Sparkles size={16} />
          <span className="text-left"><span className="block text-[12.5px] font-semibold leading-4">{t('repo.ai')}</span><span className="block text-[10.5px] leading-4 text-[var(--muted)]">{t('repo.aiSub')}</span></span>
        </button>
      </div>

      {useAi ? (
        <>
          <p className="text-[11.5px] leading-5 text-[var(--muted)]">
            Reads the README, docker-compose, Dockerfiles, package manifests, Terraform and Kubernetes files, and the AI draws the runtime architecture with flows for the main use cases.
          </p>
          <input className="dac-input w-full" placeholder={t('repo.focusPh')} value={focus} onChange={(e) => setFocus(e.target.value)} />
          <AiSettingsPanel ai={ai} open={showSettings} onToggle={() => setShowSettings((v) => !v)} />
        </>
      ) : (
        <p className="text-[11.5px] leading-5 text-[var(--muted)]">
          {t('repo.quickHelp')}
        </p>
      )}
    </DiagramDialog>
  );
}
