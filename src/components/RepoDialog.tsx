import { useRef, useState } from 'react';
import { Github, Loader2, ScanSearch, Sparkles } from 'lucide-react';
import { useStore } from '../store/diagram';
import { parse } from '../dsl/parser';
import { autoLayout } from '../model/layout';
import { AiSettingsPanel, DiagramDialog, useAiSettings, type DialogResult } from './DiagramDialog';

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
    if (!repo.trim()) { setError('Paste a GitHub repository URL.'); return; }
    if (useAi && !ai.configured) { setShowSettings(true); setError('AI analysis needs an API key. Add one below, or switch to Quick scan (no key needed).'); return; }
    setBusy(true);
    abort.current = new AbortController();
    try {
      const res = await fetch('/api/ai/repo', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(useAi ? { ...ai.body(), repo, instruction: focus || undefined, mode: 'ai' } : { repo, mode: 'heuristic' }),
        signal: abort.current.signal,
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error ?? `Request failed (${res.status})`);
      const r = parse(json.dsl);
      if (r.hasErrors) throw new Error('The generated diagram has errors.');
      const where = `${json.branch}${json.subdir ? ` / ${json.subdir}` : ''}`;
      const note = (json.source === 'heuristic'
        ? `Quick scan of ${json.files.length} files on ${where} (no AI).`
        : `AI read ${json.files.length} files on ${where}${json.rounds > 1 ? `, fixed after ${json.rounds} rounds` : ''}.`)
        + (json.truncated ? ' Very large repo: only part of it was read; paste a folder URL (…/tree/main/services/api) to focus.' : '');
      setResult({ diagram: await autoLayout(r.diagram), note });
    } catch (e) {
      if ((e as Error).name !== 'AbortError') setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const apply = () => {
    if (!result) return;
    const s = useStore.getState();
    s.load(result.diagram);
    s.set({ repoOpen: false, activeFlowId: result.diagram.flows[0]?.id });
    toast('Repository diagram created', 'success');
  };

  return (
    <DiagramDialog
      testId="repo-dialog"
      title="Diagram from a GitHub repo"
      subtitle="Point at a public repository and get its architecture as an animated diagram."
      icon={<Github size={16} />}
      iconBg="linear-gradient(135deg,#334155,#0f172a)"
      onClose={close}
      error={error}
      busy={busy}
      busyText={useAi ? 'Reading the repository and asking the AI…' : 'Reading the repository…'}
      idleText="The preview appears here before anything changes on your canvas."
      result={result}
      applyLabel="Open diagram"
      onApply={apply}
      actions={
        <>
          <button className="dac-btn dac-btn-primary" onClick={run} disabled={busy} data-testid="repo-run">
            {busy ? <Loader2 size={14} className="animate-spin" /> : useAi ? <Sparkles size={14} /> : <ScanSearch size={14} />}
            {busy ? 'Reading repo…' : 'Analyse repo'}
          </button>
          {busy && <button className="dac-btn" onClick={() => abort.current?.abort()}>Cancel</button>}
        </>
      }
    >
      <input
        className="dac-input w-full"
        placeholder="https://github.com/owner/repo  (or …/tree/branch/folder)"
        value={repo}
        onChange={(e) => setRepo(e.target.value)}
        onKeyDown={(e) => e.key === 'Enter' && run()}
        data-testid="repo-url"
        autoFocus
      />

      <div className="grid grid-cols-2 gap-2">
        <button className={`dac-format ${!useAi ? 'on' : ''}`} onClick={() => setUseAi(false)} data-testid="repo-mode-quick">
          <ScanSearch size={16} />
          <span className="text-left"><span className="block text-[12.5px] font-semibold leading-4">Quick scan</span><span className="block text-[10.5px] leading-4 text-[var(--muted)]">No key needed</span></span>
        </button>
        <button className={`dac-format ${useAi ? 'on' : ''}`} onClick={() => setUseAi(true)} data-testid="repo-mode-ai">
          <Sparkles size={16} />
          <span className="text-left"><span className="block text-[12.5px] font-semibold leading-4">AI analysis</span><span className="block text-[10.5px] leading-4 text-[var(--muted)]">Deeper, needs a key</span></span>
        </button>
      </div>

      {useAi ? (
        <>
          <p className="text-[11.5px] leading-5 text-[var(--muted)]">
            Reads the README, docker-compose, Dockerfiles, package manifests, Terraform and Kubernetes files, and the AI draws the runtime architecture with flows for the main use cases.
          </p>
          <input className="dac-input w-full" placeholder='Optional focus, e.g. "only the checkout path"' value={focus} onChange={(e) => setFocus(e.target.value)} />
          <AiSettingsPanel ai={ai} open={showSettings} onToggle={() => setShowSettings((v) => !v)} />
        </>
      ) : (
        <p className="text-[11.5px] leading-5 text-[var(--muted)]">
          Builds the diagram straight from the repo's <code>docker-compose.yml</code> (services, images, <code>depends_on</code>), or from <code>package.json</code> / <code>requirements.txt</code> dependencies (databases, caches, queues, external APIs). Fast and free; switch to AI analysis for repos without these files.
        </p>
      )}
    </DiagramDialog>
  );
}
