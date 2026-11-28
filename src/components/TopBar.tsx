import { useRef } from 'react';
import { Code2, Command, Download, Github, GraduationCap, Link2, Moon, Redo2, Sparkles, Sun, Undo2, Upload, Wand2 } from 'lucide-react';
import { startTour } from './Tour';
import { shareUrl } from '../io/share';
import { useStore } from '../store/diagram';
import { runAutoLayout } from '../store/actions';
import { importAny } from '../io/importAny';

export function useImportFile() {
  const load = useStore((s) => s.load);
  const toast = useStore((s) => s.toast);
  return async (file: File) => {
    try {
      const text = await file.text();
      const r = await importAny(text, file.name);
      load(r.diagram);
      toast(`Imported ${r.format}: ${r.diagram.nodes.length} nodes, ${r.diagram.edges.length} edges`, 'success');
      for (const w of r.warnings) toast(w, 'info');
    } catch (e) {
      toast(`Import failed: ${(e as Error).message}`, 'error');
    }
  };
}

export function TopBar() {
  const name = useStore((s) => s.diagram.name);
  const theme = useStore((s) => s.theme);
  const codeOpen = useStore((s) => s.codeOpen);
  const canUndo = useStore((s) => s.past.length > 0);
  const canRedo = useStore((s) => s.future.length > 0);
  const { set, undo, redo } = useStore.getState();
  const fileRef = useRef<HTMLInputElement>(null);
  const importFile = useImportFile();

  const copyShareLink = async () => {
    const { diagram, toast } = useStore.getState();
    const url = shareUrl(diagram);
    try {
      await navigator.clipboard.writeText(url);
      toast(url.length > 8000 ? `Link copied (${Math.round(url.length / 1000)} KB, long: some chat apps may cut it)` : 'Share link copied. Anyone who opens it gets their own copy.', 'success');
    } catch {
      toast('Could not access the clipboard', 'error');
    }
  };

  return (
    <header className="flex h-12 shrink-0 items-center gap-2 border-b border-[var(--border)] bg-[var(--panel)] px-3">
      <div className="flex items-center gap-2 pr-2">
        <div className="grid h-7 w-7 place-items-center rounded-lg bg-gradient-to-br from-indigo-500 to-violet-500 shadow-sm shadow-indigo-500/30">
          <svg width="16" height="16" viewBox="0 0 32 32"><circle cx="9" cy="16" r="4" fill="white" /><circle cx="23" cy="9" r="4" fill="white" /><circle cx="23" cy="23" r="4" fill="white" /><path d="M12 15l8-5M12 17l8 5" stroke="white" strokeWidth="2.4" /></svg>
        </div>
        <span className="text-[14px] font-bold tracking-tight">draw<span className="text-[var(--accent)]">-as-</span>code</span>
      </div>
      <div className="mx-1 h-5 w-px bg-[var(--border)]" />
      <span className="max-w-[280px] truncate text-[13px] text-[var(--muted)]" data-testid="doc-title">{name}</span>

      <div className="ml-auto flex items-center gap-1">
        <button className="dac-icon-btn" disabled={!canUndo} onClick={undo} title="Undo (Ctrl+Z)"><Undo2 size={16} /></button>
        <button className="dac-icon-btn" disabled={!canRedo} onClick={redo} title="Redo (Ctrl+Shift+Z)"><Redo2 size={16} /></button>
        <div className="mx-1 h-5 w-px bg-[var(--border)]" />
        <button className="dac-btn" onClick={startTour} title="Guided tour: build your first animated diagram" data-testid="tour-btn"><GraduationCap size={14} /> Tour</button>
        <button className="dac-btn" onClick={() => runAutoLayout()} title="Auto-layout"><Wand2 size={14} /> Layout</button>
        <button className={`dac-btn ${codeOpen ? '!border-[var(--accent)] !text-[var(--accent)]' : ''}`} onClick={() => set({ codeOpen: !codeOpen })} title="Toggle code (Ctrl+/)" data-testid="toggle-code">
          <Code2 size={14} /> Code
        </button>
        <button className="dac-btn" onClick={() => fileRef.current?.click()} title="Import .dac.json, .drawio, Mermaid" data-testid="import-btn"><Upload size={14} /> Import</button>
        <input
          ref={fileRef}
          type="file"
          hidden
          accept=".json,.drawio,.dio,.xml,.mmd,.mermaid,.md,.txt,.dac"
          data-testid="import-input"
          onChange={(e) => { const f = e.target.files?.[0]; if (f) importFile(f); e.target.value = ''; }}
        />
        <button className="dac-btn" onClick={() => set({ repoOpen: true })} title="Create a diagram from a GitHub repository (no AI key needed)" data-testid="repo-btn"><Github size={14} /> From GitHub</button>
        <button className="dac-btn dac-ai-btn" onClick={() => set({ aiOpen: true })} title="Create or change a diagram with Claude or another AI (Ctrl+I)" data-testid="ai-btn"><Sparkles size={14} /> Ask AI</button>
        <button className="dac-btn" onClick={copyShareLink} title="Copy a link that opens this diagram (nothing is uploaded: the diagram is inside the link)" data-testid="share-btn"><Link2 size={14} /> Share</button>
        <button className="dac-btn dac-btn-primary" onClick={() => set({ exportOpen: true })} title="Export (Ctrl+E)" data-testid="export-btn"><Download size={14} /> Export</button>
        <div className="mx-1 h-5 w-px bg-[var(--border)]" />
        <button className="dac-icon-btn" onClick={() => set({ paletteOpen: true })} title="Command palette (Ctrl+K)"><Command size={16} /></button>
        <button className="dac-icon-btn" onClick={() => set({ theme: theme === 'dark' ? 'light' : 'dark' })} title="Toggle theme" data-testid="theme-toggle">
          {theme === 'dark' ? <Sun size={16} /> : <Moon size={16} />}
        </button>
      </div>
    </header>
  );
}
