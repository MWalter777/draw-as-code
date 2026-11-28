import { useRef, useState } from 'react';
import { Code2, Command, Download, Github, GraduationCap, Link2, Moon, MoreVertical, PanelLeft, PanelRight, Redo2, Sparkles, Sun, Undo2, Upload, Wand2 } from 'lucide-react';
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
  const leftOpen = useStore((s) => s.leftOpen);
  const rightOpen = useStore((s) => s.rightOpen);
  const [more, setMore] = useState(false);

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

  const L = ({ children }: { children: React.ReactNode }) => <span className="dac-label">{children}</span>;
  const run = (f: () => void) => () => { setMore(false); f(); };
  const toggleTheme = () => set({ theme: theme === 'dark' ? 'light' : 'dark' });

  return (
    <header className="relative flex h-12 shrink-0 items-center gap-1.5 border-b border-[var(--border)] bg-[var(--panel)] px-2 sm:gap-2 sm:px-3">
      <button className="dac-icon-btn dac-only-narrow" onClick={() => set({ leftOpen: !leftOpen, rightOpen: false, codeOpen: false })} title="Shapes and templates" aria-label="Shapes and templates" aria-pressed={leftOpen} data-testid="toggle-library">
        <PanelLeft size={17} />
      </button>
      <div className="flex items-center gap-2 pr-1">
        <div className="grid h-7 w-7 shrink-0 place-items-center rounded-lg bg-gradient-to-br from-indigo-500 to-violet-500 shadow-sm shadow-indigo-500/30">
          <svg width="16" height="16" viewBox="0 0 32 32"><circle cx="9" cy="16" r="4" fill="white" /><circle cx="23" cy="9" r="4" fill="white" /><circle cx="23" cy="23" r="4" fill="white" /><path d="M12 15l8-5M12 17l8 5" stroke="white" strokeWidth="2.4" /></svg>
        </div>
        <span className="dac-hide-phone text-[14px] font-bold tracking-tight">draw<span className="text-[var(--accent)]">-as-</span>code</span>
      </div>
      <div className="dac-hide-narrow mx-1 h-5 w-px bg-[var(--border)]" />
      <span className="dac-hide-narrow min-w-0 max-w-[280px] truncate text-[13px] text-[var(--muted)]" data-testid="doc-title">{name}</span>

      <div className="ml-auto flex items-center gap-1">
        <button className="dac-icon-btn" disabled={!canUndo} onClick={undo} title="Undo (Ctrl+Z)" aria-label="Undo"><Undo2 size={16} /></button>
        <button className="dac-icon-btn" disabled={!canRedo} onClick={redo} title="Redo (Ctrl+Shift+Z)" aria-label="Redo"><Redo2 size={16} /></button>
        <div className="mx-1 h-5 w-px bg-[var(--border)]" />
        <button className="dac-btn dac-hide-narrow" onClick={startTour} title="Guided tour: build your first animated diagram" aria-label="Tour" data-testid="tour-btn"><GraduationCap size={14} /> <L>Tour</L></button>
        <button className="dac-btn dac-hide-narrow" onClick={() => runAutoLayout()} title="Auto-layout" aria-label="Layout"><Wand2 size={14} /> <L>Layout</L></button>
        <button className={`dac-btn ${codeOpen ? '!border-[var(--accent)] !text-[var(--accent)]' : ''}`} onClick={() => set({ codeOpen: !codeOpen, leftOpen: false, rightOpen: false })} title="Toggle code (Ctrl+/)" aria-label="Code" data-testid="toggle-code">
          <Code2 size={14} /> <L>Code</L>
        </button>
        <button className="dac-btn dac-hide-narrow" onClick={() => fileRef.current?.click()} title="Import .dac.json, .drawio, Mermaid" aria-label="Import" data-testid="import-btn"><Upload size={14} /> <L>Import</L></button>
        <input
          ref={fileRef}
          type="file"
          hidden
          accept=".json,.drawio,.dio,.xml,.mmd,.mermaid,.md,.txt,.dac"
          data-testid="import-input"
          onChange={(e) => { const f = e.target.files?.[0]; if (f) importFile(f); e.target.value = ''; }}
        />
        <button className="dac-btn dac-hide-narrow" onClick={() => set({ repoOpen: true })} title="Create a diagram from a GitHub repository (no AI key needed)" aria-label="From GitHub" data-testid="repo-btn"><Github size={14} /> <L>From GitHub</L></button>
        <button className="dac-btn dac-ai-btn" onClick={() => set({ aiOpen: true })} title="Create or change a diagram with Claude or another AI (Ctrl+I)" aria-label="Ask AI" data-testid="ai-btn"><Sparkles size={14} /> <L>Ask AI</L></button>
        <button className="dac-btn dac-hide-narrow" onClick={copyShareLink} title="Copy a link that opens this diagram (nothing is uploaded: the diagram is inside the link)" aria-label="Share" data-testid="share-btn"><Link2 size={14} /> <L>Share</L></button>
        <button className="dac-btn dac-btn-primary" onClick={() => set({ exportOpen: true })} title="Export (Ctrl+E)" aria-label="Export" data-testid="export-btn"><Download size={14} /> <L>Export</L></button>
        <div className="dac-hide-narrow mx-1 h-5 w-px bg-[var(--border)]" />
        <button className="dac-icon-btn dac-hide-narrow" onClick={() => set({ paletteOpen: true })} title="Command palette (Ctrl+K)" aria-label="Command palette"><Command size={16} /></button>
        <button className="dac-icon-btn dac-hide-narrow" onClick={toggleTheme} title="Toggle theme" aria-label="Toggle theme" data-testid="theme-toggle">
          {theme === 'dark' ? <Sun size={16} /> : <Moon size={16} />}
        </button>
        <div className="dac-only-narrow relative">
          <button className="dac-icon-btn" onClick={() => setMore(!more)} title="More actions" aria-label="More actions" aria-expanded={more} data-testid="more-btn"><MoreVertical size={17} /></button>
          {more && (
            <>
              <div className="fixed inset-0 z-[69]" onClick={() => setMore(false)} />
              <div className="dac-menu" role="menu" data-testid="more-menu">
                <button role="menuitem" onClick={run(() => set({ repoOpen: true }))}><Github size={15} /> From GitHub</button>
                <button role="menuitem" onClick={run(copyShareLink)} data-testid="more-share"><Link2 size={15} /> Copy share link</button>
                <button role="menuitem" onClick={run(() => fileRef.current?.click())}><Upload size={15} /> Import a file</button>
                <button role="menuitem" onClick={run(() => runAutoLayout())}><Wand2 size={15} /> Auto-layout</button>
                <button role="menuitem" onClick={run(startTour)}><GraduationCap size={15} /> Guided tour</button>
                <button role="menuitem" onClick={run(() => set({ paletteOpen: true }))}><Command size={15} /> All commands</button>
                <button role="menuitem" onClick={run(toggleTheme)}>{theme === 'dark' ? <Sun size={15} /> : <Moon size={15} />} {theme === 'dark' ? 'Light theme' : 'Dark theme'}</button>
              </div>
            </>
          )}
        </div>
        <button className="dac-icon-btn dac-only-narrow" onClick={() => set({ rightOpen: !rightOpen, leftOpen: false, codeOpen: false })} title="Details: inspector and flows" aria-label="Details" aria-pressed={rightOpen} data-testid="toggle-details">
          <PanelRight size={17} />
        </button>
      </div>
    </header>
  );
}
