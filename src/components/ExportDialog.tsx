import { useEffect, useMemo, useRef, useState } from 'react';
import { Clipboard, Download, FileCode2, FileImage, FileJson, Film, ImagePlay, Loader2, X, Workflow } from 'lucide-react';
import { useStore } from '../store/diagram';
import { renderToSvg } from '../render/svg';
import { copyPngToClipboard, downloadBlob, exportPngBlob, exportSvgBlob, slug } from '../io/image';
import { exportGif, exportVideo, canEncodeMp4 } from '../io/video';
import { exportNative } from '../io/native';
import { exportMermaid } from '../io/mermaid';
import { serialize } from '../dsl/serializer';
import type { ThemeName } from '../render/theme';
import type { MessageKey } from '../i18n';
import { useT } from '../store/locale';
import { useDialog } from './useDialog';
import { useSupport } from '../store/support';
import { trackEvent } from '../analytics/events';
import { diagramSize } from '../analytics/studio';

/** Format names and subtitles that need translating (the rest are proper names). */
const FMT_KEYS: Record<string, MessageKey> = {
  Video: 'exp.video', Project: 'exp.project', Code: 'exp.code',
  'High-res image': 'exp.png', 'Vector, editable': 'exp.svg', 'Animated flow': 'exp.gif', 'DSL text': 'exp.dsl',
};

type Format = 'png' | 'svg' | 'gif' | 'mp4' | 'json' | 'mermaid' | 'dsl';

const FORMATS: { id: Format; title: string; sub: string; icon: React.ReactNode; animated?: boolean }[] = [
  { id: 'png', title: 'PNG', sub: 'High-res image', icon: <FileImage size={16} /> },
  { id: 'svg', title: 'SVG', sub: 'Vector, editable', icon: <FileCode2 size={16} /> },
  { id: 'gif', title: 'GIF', sub: 'Animated flow', icon: <ImagePlay size={16} />, animated: true },
  { id: 'mp4', title: 'Video', sub: canEncodeMp4() ? 'MP4 (H.264)' : 'WebM', icon: <Film size={16} />, animated: true },
  { id: 'json', title: 'Project', sub: '.dac.json', icon: <FileJson size={16} /> },
  { id: 'mermaid', title: 'Mermaid', sub: 'flowchart', icon: <Workflow size={16} /> },
  { id: 'dsl', title: 'Code', sub: 'DSL text', icon: <FileCode2 size={16} /> },
];

export function ExportDialog() {
  const open = useStore((s) => s.exportOpen);
  const set = useStore((s) => s.set);
  const d = useStore((s) => s.diagram);
  const appTheme = useStore((s) => s.theme);
  const activeFlowId = useStore((s) => s.activeFlowId);
  const toast = useStore((s) => s.toast);
  const t = useT();
  const lx = (s: string) => (FMT_KEYS[s] ? t(FMT_KEYS[s]) : s);
  const [format, setFormat] = useState<Format>('png');
  const [theme, setTheme] = useState<ThemeName>(appTheme);
  const [scale, setScale] = useState(2);
  const [transparent, setTransparent] = useState(false);
  const [flowId, setFlowId] = useState(activeFlowId);
  const [fps, setFps] = useState(24);
  const [width, setWidth] = useState(1280);
  const [captions, setCaptions] = useState(true);
  const [busy, setBusy] = useState<number | null>(null);
  const abort = useRef<AbortController | undefined>(undefined);

  useEffect(() => { if (open) { setTheme(appTheme); setFlowId(activeFlowId ?? d.flows[0]?.id); } }, [open]); // eslint-disable-line react-hooks/exhaustive-deps

  // GIFs get lighter defaults; video can afford more.
  useEffect(() => {
    if (format === 'gif') { setFps(15); setWidth(960); }
    if (format === 'mp4') { setFps(30); setWidth(1280); }
  }, [format]);

  const fmt = FORMATS.find((f) => f.id === format)!;
  const preview = useMemo(() => {
    if (!open) return '';
    const flow = d.flows.find((f) => f.id === flowId);
    const animated = fmt.animated && flow;
    return renderToSvg(d, { theme, background: !transparent || !!fmt.animated, idPrefix: 'pv', ...(animated ? { flowId: flow!.id, time: 600, captions } : {}) }).svg
      .replace(/width="\d+" height="\d+"/, 'preserveAspectRatio="xMidYMid meet"');
  }, [open, d, theme, transparent, fmt, flowId, captions]);

  const dialogRef = useRef<HTMLDivElement>(null);
  const close = () => { abort.current?.abort(); set({ exportOpen: false }); setBusy(null); };
  useDialog(dialogRef, close, open);
  if (!open) return null;
  const base = slug(d.name);

  const run = async () => {
    const started = performance.now();
    trackEvent('export_started', { format: fmt.id, ...diagramSize() });
    try {
      const opts = { theme, background: !transparent };
      if (format === 'png') downloadBlob(await exportPngBlob(d, { ...opts, scale }), `${base}.png`);
      else if (format === 'svg') downloadBlob(exportSvgBlob(d, opts), `${base}.svg`);
      else if (format === 'json') downloadBlob(new Blob([exportNative(d)], { type: 'application/json' }), `${base}.dac.json`);
      else if (format === 'dsl') downloadBlob(new Blob([serialize(d)], { type: 'text/plain' }), `${base}.dac`);
      else if (format === 'mermaid') {
        const r = exportMermaid(d);
        downloadBlob(new Blob([r.text], { type: 'text/plain' }), `${base}.mmd`);
        r.warnings.forEach((w) => toast(w, 'info'));
      } else {
        if (!flowId) { toast(t('exp.needFlow'), 'error'); trackEvent('export_failed', { format: fmt.id, error_type: 'no_flow' }); return; }
        abort.current = new AbortController();
        setBusy(0);
        const o = { flowId, theme, fps, maxWidth: width, captions, onProgress: (p: number) => setBusy(p), signal: abort.current.signal };
        if (format === 'gif') downloadBlob(await exportGif(d, o), `${base}.gif`);
        else { const r = await exportVideo(d, o); downloadBlob(r.blob, `${base}.${r.ext}`); }
      }
      toast(t('exp.done', { format: lx(fmt.title) }), 'success');
      useSupport.getState().noteExport();
      trackEvent('export_completed', { format: fmt.id, duration_ms: Math.round(performance.now() - started), ...diagramSize() });
      setBusy(null);
    } catch (e) {
      setBusy(null);
      const aborted = (e as Error).name === 'AbortError';
      trackEvent('export_failed', { format: fmt.id, error_type: aborted ? 'cancelled' : 'error', duration_ms: Math.round(performance.now() - started) });
      if (!aborted) toast(t('exp.failed', { error: (e as Error).message }), 'error');
    }
  };

  const copy = async () => {
    try {
      await copyPngToClipboard(d, { theme, background: !transparent, scale });
      trackEvent('export_completed', { format: 'png_clipboard', ...diagramSize() });
      toast(t('exp.copied'), 'success');
    } catch (e) {
      toast(t('exp.copyFailed', { error: (e as Error).message }), 'error');
      trackEvent('export_failed', { format: 'png_clipboard', error_type: 'clipboard_blocked' });
    }
  };

  return (
    <div className="dac-modal-backdrop" onMouseDown={(e) => e.target === e.currentTarget && close()}>
      <div className="dac-modal max-h-[calc(100dvh-16px)] w-[860px] max-w-[calc(100vw-16px)] overflow-y-auto" role="dialog" aria-modal="true" aria-label={t('exp.title')} data-testid="export-dialog" ref={dialogRef} tabIndex={-1}>
        <div className="flex items-center justify-between border-b border-[var(--border)] px-5 py-3.5">
          <div>
            <div className="text-[15px] font-semibold">{t('exp.title')}</div>
            <div className="text-[12px] text-[var(--muted)]">{t('exp.sub')}</div>
          </div>
          <button className="dac-icon-btn" onClick={close} aria-label={t('common.close')} data-testid="export-close"><X size={16} /></button>
        </div>
        <div className="grid grid-cols-1 gap-0 md:grid-cols-[1fr_300px]">
          <div className="dac-checker m-4 grid min-h-[200px] md:min-h-[340px] place-items-center overflow-hidden rounded-xl border border-[var(--border)]">
            <div className="h-full max-h-[420px] w-full p-3 [&>svg]:h-full [&>svg]:w-full" dangerouslySetInnerHTML={{ __html: preview }} />
          </div>
          <div className="border-l border-[var(--border)] p-4">
            <div className="mb-4 grid grid-cols-2 gap-1.5">
              {FORMATS.map((f) => (
                <button key={f.id} onClick={() => setFormat(f.id)} className={`dac-format ${format === f.id ? 'on' : ''}`} data-testid={`fmt-${f.id}`}>
                  {f.icon}
                  <span className="text-left"><span className="block text-[12.5px] font-semibold leading-4">{lx(f.title)}</span><span className="block text-[10.5px] leading-4 text-[var(--muted)]">{lx(f.sub)}</span></span>
                </button>
              ))}
            </div>
            {['png', 'svg', 'gif', 'mp4'].includes(format) && (
              <Row label={t('exp.theme')}>
                <div className="dac-seg">
                  {(['light', 'dark'] as const).map((th) => <button key={th} className={theme === th ? 'on' : ''} aria-pressed={theme === th} onClick={() => setTheme(th)}>{th === 'light' ? t('common.light') : t('common.dark')}</button>)}
                </div>
              </Row>
            )}
            {format === 'png' && (
              <Row label={t('exp.resolution')}>
                <div className="dac-seg">{[1, 2, 3, 4].map((s) => <button key={s} className={scale === s ? 'on' : ''} aria-pressed={scale === s} onClick={() => setScale(s)}>{s}×</button>)}</div>
              </Row>
            )}
            {(format === 'png' || format === 'svg') && (
              <label className="mb-3 flex items-center gap-2 text-[12px]"><input type="checkbox" checked={transparent} onChange={(e) => setTransparent(e.target.checked)} /> {t('exp.transparent')}</label>
            )}
            {fmt.animated && (
              <>
                <Row label={t('exp.flow')}>
                  <select className="dac-input" value={flowId ?? ''} onChange={(e) => setFlowId(e.target.value)}>
                    {d.flows.length === 0 && <option value="">{t('exp.noFlows')}</option>}
                    {d.flows.map((f) => <option key={f.id} value={f.id}>{f.name}</option>)}
                  </select>
                </Row>
                {(d.flows.find((f) => f.id === flowId)?.steps.some((s) => s.note) || d.nodes.some((n) => n.comment)) && (
                  <label className="mb-3 flex items-center gap-2 text-[12px]"><input type="checkbox" checked={captions} onChange={(e) => setCaptions(e.target.checked)} data-testid="export-captions" /> {t('exp.captions')}</label>
                )}
                <Row label={t('exp.fps')}>
                  <div className="dac-seg">{(format === 'gif' ? [12, 15, 20, 24] : [24, 30, 60]).map((v) => <button key={v} className={fps === v ? 'on' : ''} aria-pressed={fps === v} onClick={() => setFps(v)}>{v}</button>)}</div>
                </Row>
                <Row label={t('exp.width')}>
                  <div className="dac-seg">{(format === 'gif' ? [640, 960, 1280] : [960, 1280, 1920]).map((v) => <button key={v} className={width === v ? 'on' : ''} aria-pressed={width === v} onClick={() => setWidth(v)}>{v}px</button>)}</div>
                </Row>
              </>
            )}
            {busy !== null && (
              <div className="mb-3">
                <div className="mb-1 flex justify-between text-[11px] text-[var(--muted)]"><span>{t('exp.rendering')}</span><span>{Math.round(busy * 100)}%</span></div>
                <div className="h-1.5 overflow-hidden rounded-full bg-[var(--hover)]"><div className="h-full rounded-full bg-[var(--accent)] transition-[width]" style={{ width: `${busy * 100}%` }} /></div>
              </div>
            )}
            <div className="mt-2 flex gap-2">
              <button className="dac-btn dac-btn-primary flex-1 justify-center" onClick={run} disabled={busy !== null} data-testid="do-export">
                {busy !== null ? <Loader2 size={14} className="animate-spin" /> : <Download size={14} />} {t('exp.download', { format: lx(FORMATS.find((f) => f.id === format)?.title ?? '') })}
              </button>
              {format === 'png' && <button className="dac-btn" onClick={copy} title={t('exp.copyPng')}><Clipboard size={14} /></button>}
              {busy !== null && <button className="dac-btn" onClick={() => abort.current?.abort()}>{t('common.cancel')}</button>}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="mb-3">
      <div className="mb-1 text-[11px] font-medium text-[var(--muted)]">{label}</div>
      {children}
    </div>
  );
}
