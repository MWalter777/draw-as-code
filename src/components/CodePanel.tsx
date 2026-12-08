import { useEffect, useRef, useState } from 'react';
import { tr } from '../i18n';
import { useT } from '../store/locale';
import { Compartment, EditorState } from '@codemirror/state';
import { EditorView, keymap, lineNumbers, highlightActiveLine, highlightActiveLineGutter, drawSelection } from '@codemirror/view';
import { defaultKeymap, history, historyKeymap, indentWithTab } from '@codemirror/commands';
import { StreamLanguage, HighlightStyle, syntaxHighlighting, bracketMatching, indentOnInput } from '@codemirror/language';
import { lintGutter, setDiagnostics, type Diagnostic as CmDiagnostic } from '@codemirror/lint';
import { tags as t } from '@lezer/highlight';
import { AlertTriangle, CheckCircle2, Code2, Copy, X } from 'lucide-react';
import { parse, type Diagnostic } from '../dsl/parser';
import { serialize } from '../dsl/serializer';
import { mergeLayout, placeNew } from '../model/layout';
import { useStore } from '../store/diagram';
import { GROUPS, SHAPES } from '../library/shapes';

const KINDS = new Set([...SHAPES.flatMap((s) => [s.kind, ...s.aliases]), ...GROUPS.flatMap((g) => [g.kind, ...g.aliases])]);
const KEYWORDS = new Set(['title', 'direction', 'flow']);

const dslLanguage = StreamLanguage.define<{ lineStart: boolean }>({
  startState: () => ({ lineStart: true }),
  token(stream, state) {
    if (stream.sol()) state.lineStart = true;
    if (stream.eatSpace()) return null;
    if (stream.match('#') || stream.match('//')) { stream.skipToEnd(); return 'comment'; }
    if (stream.match(/^"(?:[^"\\]|\\.)*"?/)) { state.lineStart = false; return 'string'; }
    if (stream.match(/^(->|~>|=>|<-)/)) { state.lineStart = false; return 'operator'; }
    if (stream.match(/^[0-9]+(\.[0-9]+)?(ms|s)\b/)) return 'number';
    if (stream.match(/^[a-z_]+=/i)) { stream.match(/^("[^"]*"|[^\s{},]+)/); return 'attributeName'; }
    if (stream.match(/^:/)) { stream.skipToEnd(); return 'string'; }
    if (stream.match(/^[{}]/)) return 'brace';
    if (stream.match(/^[&,]/)) return 'operator';
    const m = stream.match(/^[A-Za-z0-9_][A-Za-z0-9_.\-]*/) as RegExpMatchArray | null;
    if (m) {
      const w = m[0].replace(/-$/, '');
      if (w.length !== m[0].length) stream.backUp(1);
      const first = state.lineStart;
      state.lineStart = false;
      if (first && KEYWORDS.has(w)) return 'keyword';
      if (first && KINDS.has(w.toLowerCase()) && /^\s+[A-Za-z0-9_]/.test(stream.string.slice(stream.pos))) return 'typeName';
      return 'variableName';
    }
    stream.next();
    return null;
  },
  languageData: { commentTokens: { line: '#' } },
});

const highlight = HighlightStyle.define([
  { tag: t.keyword, color: 'var(--cm-keyword)', fontWeight: '600' },
  { tag: t.typeName, color: 'var(--cm-type)', fontWeight: '600' },
  { tag: t.string, color: 'var(--cm-string)' },
  { tag: t.comment, color: 'var(--cm-comment)', fontStyle: 'italic' },
  { tag: t.operator, color: 'var(--cm-operator)', fontWeight: '700' },
  { tag: t.number, color: 'var(--cm-number)' },
  { tag: t.attributeName, color: 'var(--cm-attr)' },
  { tag: t.variableName, color: 'var(--cm-text)' },
  { tag: t.brace, color: 'var(--cm-operator)' },
]);

const cmTheme = EditorView.theme({
  '&': { height: '100%', fontSize: '12.5px', backgroundColor: 'transparent', color: 'var(--cm-text)' },
  '.cm-scroller': { fontFamily: "ui-monospace, 'Cascadia Code', 'JetBrains Mono', Menlo, Consolas, monospace", lineHeight: '1.65' },
  '.cm-gutters': { backgroundColor: 'transparent', border: 'none', color: 'var(--cm-gutter)' },
  '.cm-activeLine': { backgroundColor: 'var(--cm-active)' },
  '.cm-activeLineGutter': { backgroundColor: 'transparent', color: 'var(--cm-text)' },
  '&.cm-focused': { outline: 'none' },
  '.cm-cursor': { borderLeftColor: 'var(--cm-text)' },
  '.cm-selectionBackground, &.cm-focused .cm-selectionBackground, ::selection': { backgroundColor: 'var(--cm-selection) !important' },
  '.cm-tooltip': { backgroundColor: 'var(--panel)', border: '1px solid var(--border)', borderRadius: '8px', color: 'var(--text)' },
});

function toCm(diags: Diagnostic[], len: number): CmDiagnostic[] {
  return diags.map((d) => ({ from: Math.min(d.from, len), to: Math.min(Math.max(d.to, d.from + 1), len), severity: d.severity, message: d.message }));
}

export function CodePanel() {
  const t = useT();
  const host = useRef<HTMLDivElement>(null);
  const view = useRef<EditorView | undefined>(undefined);
  const applying = useRef(false);
  const lastRevision = useRef(-1);
  const timer = useRef<number | undefined>(undefined);
  const [status, setStatus] = useState<{ errors: number; warnings: number }>({ errors: 0, warnings: 0 });
  const set = useStore((s) => s.set);

  useEffect(() => {
    const commit = (text: string) => {
      const r = parse(text);
      const v = view.current;
      if (v) v.dispatch(setDiagnostics(v.state, toCm(r.diagnostics, v.state.doc.length)));
      const errors = r.diagnostics.filter((d) => d.severity === 'error').length;
      setStatus({ errors, warnings: r.diagnostics.length - errors });
      if (r.hasErrors) return; // keep last valid model on the canvas
      const s = useStore.getState();
      const { diagram, unplaced } = mergeLayout(s.diagram, r.diagram);
      // Keep flow ids stable by position so the active flow stays selected.
      diagram.flows = diagram.flows.map((f, i) => ({ ...f, id: s.diagram.flows[i]?.id ?? f.id }));
      const placed = placeNew(diagram, unplaced);
      if (serialize(placed) === serialize(s.diagram) && unplaced.length === 0) return;
      s.update(() => placed, { origin: 'code', checkpoint: 'coalesce' });
      lastRevision.current = useStore.getState().revision;
    };

    const editable = new Compartment();
    const lock = (ro: boolean) => [EditorState.readOnly.of(ro), EditorView.editable.of(!ro)];
    const state = EditorState.create({
      doc: serialize(useStore.getState().diagram),
      extensions: [
        editable.of(lock(useStore.getState().readOnly)),
        lineNumbers(), highlightActiveLineGutter(), highlightActiveLine(), drawSelection(), history(), bracketMatching(), indentOnInput(),
        keymap.of([indentWithTab, ...defaultKeymap, ...historyKeymap]),
        dslLanguage, syntaxHighlighting(highlight), cmTheme, lintGutter(),
        EditorView.updateListener.of((u) => {
          if (!u.docChanged || applying.current) return;
          window.clearTimeout(timer.current);
          const text = u.state.doc.toString();
          timer.current = window.setTimeout(() => commit(text), 300);
        }),
      ],
    });
    view.current = new EditorView({ state, parent: host.current! });
    lastRevision.current = useStore.getState().revision;

    // External model changes (canvas, panels, undo, load) → rewrite the code.
    const unsub = useStore.subscribe((s) => {
      if (s.revision === lastRevision.current) return;
      lastRevision.current = s.revision;
      if (s.origin === 'code') return;
      const v = view.current!;
      const text = serialize(s.diagram);
      if (text === v.state.doc.toString()) return;
      window.clearTimeout(timer.current);
      applying.current = true;
      v.dispatch({ changes: { from: 0, to: v.state.doc.length, insert: text } });
      v.dispatch(setDiagnostics(v.state, []));
      applying.current = false;
      setStatus({ errors: 0, warnings: 0 });
    });
    // View-only documents: the code can be read and copied, not typed into.
    let ro = useStore.getState().readOnly;
    const unsubRo = useStore.subscribe((s) => {
      if (s.readOnly === ro) return;
      ro = s.readOnly;
      view.current?.dispatch({ effects: editable.reconfigure(lock(ro)) });
    });
    return () => { unsub(); unsubRo(); view.current?.destroy(); window.clearTimeout(timer.current); };
  }, []);

  const copy = () => {
    navigator.clipboard.writeText(view.current?.state.doc.toString() ?? '');
    useStore.getState().toast(tr('toast.codeCopied'), 'success');
  };

  return (
    <div className="flex h-full flex-col" data-testid="code-panel">
      <div className="flex items-center gap-2 border-b border-[var(--border)] px-3 py-2">
        <Code2 size={15} className="text-[var(--accent)]" />
        <span className="text-[13px] font-semibold">{t('code.title')}</span>
        <span className="ml-1 flex items-center gap-1 text-[11px] text-[var(--muted)]">
          {status.errors ? (
            <><AlertTriangle size={12} className="text-rose-500" />{t('code.errorsPaused', { n: status.errors })}</>
          ) : status.warnings ? (
            <><AlertTriangle size={12} className="text-amber-500" />{t('code.warnings', { n: status.warnings })}</>
          ) : (
            <><CheckCircle2 size={12} className="text-emerald-500" />{t('code.inSync')}</>
          )}
        </span>
        <div className="ml-auto flex items-center gap-1">
          <button className="dac-icon-btn" title={t('code.copy')} onClick={copy}><Copy size={14} /></button>
          <button className="dac-icon-btn" title={t('code.hide')} onClick={() => set({ codeOpen: false })}><X size={14} /></button>
        </div>
      </div>
      <div ref={host} className="dac-code min-h-0 flex-1 overflow-hidden" />
      <details className="border-t border-[var(--border)] px-3 py-2 text-[11.5px] text-[var(--muted)]">
        <summary className="cursor-pointer select-none font-medium" data-track="editor_help_opened" data-track-id="syntax_cheatsheet" data-track-section="code_panel" data-track-feature="syntax_cheatsheet">{t('code.cheatsheet')}</summary>
        <pre className="mt-2 whitespace-pre-wrap font-mono leading-5">{`svc api "Orders API"      # <kind> <id> "label"
vpc prod "Prod" { ... }   # group block
a -> b : HTTPS            # sync edge + label
a ~> q                    # async (dashed)
a => b                    # emphasis
a -> b, c                 # fan-out
flow "Checkout" color=#22c55e {
  a -> b "POST" 800ms
  & b -> c                # parallel
  & b -> d delay=0.5s     # starts 0.5 s later
  a <- b "200"            # response
}`}</pre>
        <div className="mt-1">Kinds: {SHAPES.map((s) => s.kind).join(', ')}; groups: {GROUPS.map((g) => g.kind).join(', ')}</div>
      </details>
    </div>
  );
}
