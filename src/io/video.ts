import { GIFEncoder, quantize, applyPalette } from 'gifenc';
import { Muxer, ArrayBufferTarget } from 'mp4-muxer';
import type { Diagram } from '../model/types';
import { renderToSvg, type RenderOptions } from '../render/svg';
import { buildTimeline } from '../animation/timeline';
import { loadSvgImage } from './image';

export interface AnimExportOptions {
  flowId: string;
  theme: RenderOptions['theme'];
  fps: number;
  /** Max output width in px; the frame is scaled down to fit. */
  maxWidth: number;
  background?: boolean;
  /** Add the step narration bar (flows with notes only). */
  captions?: boolean;
  onProgress?: (fraction: number) => void;
  signal?: AbortSignal;
}

function prepare(d: Diagram, o: AnimExportOptions) {
  const flow = d.flows.find((f) => f.id === o.flowId);
  if (!flow) throw new Error('Pick a flow to animate');
  if (!flow.steps.length) throw new Error('This flow has no steps yet');
  const timeline = buildTimeline(d, flow);
  const base = renderToSvg(d, { theme: o.theme, flowId: flow.id, time: 0, timeline, captions: o.captions });
  const scale = Math.min(2, o.maxWidth / base.width);
  // Video encoders need even dimensions.
  const width = Math.max(2, Math.floor((base.width * scale) / 2) * 2);
  const height = Math.max(2, Math.floor((base.height * scale) / 2) * 2);
  const frames = Math.max(1, Math.ceil((timeline.total / 1000) * o.fps));
  const svgAt = (i: number) => renderToSvg(d, { theme: o.theme, flowId: flow.id, time: (i / o.fps) * 1000, timeline, frame: base.frame, background: o.background, captions: o.captions }).svg;
  return { width, height, frames, svgAt, base, scale: width / base.width };
}

/** Rasterise one frame at exactly w×h (encoders need exact, even sizes; resizing a canvas would clear it). */
async function frameCanvas(svg: string, w: number, h: number, _baseW: number, _baseH: number, canvas: HTMLCanvasElement) {
  const img = await loadSvgImage(svg);
  if (canvas.width !== w) canvas.width = w;
  if (canvas.height !== h) canvas.height = h;
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
  ctx.clearRect(0, 0, w, h);
  ctx.drawImage(img, 0, 0, w, h);
  return canvas;
}

export async function exportGif(d: Diagram, o: AnimExportOptions): Promise<Blob> {
  const { width, height, frames, svgAt, base } = prepare(d, { ...o, background: true });
  const gif = GIFEncoder();
  const canvas = document.createElement('canvas');
  const delay = Math.round(1000 / o.fps);
  let palette: number[][] | undefined;
  for (let i = 0; i < frames; i++) {
    if (o.signal?.aborted) throw new DOMException('Cancelled', 'AbortError');
    const c = await frameCanvas(svgAt(i), width, height, base.width, base.height, canvas);
    const { data } = c.getContext('2d', { willReadFrequently: true })!.getImageData(0, 0, width, height);
    // A shared palette from the first frame keeps colours stable and avoids flicker;
    // refresh it occasionally so packet colours stay accurate.
    if (!palette || i % 20 === 0) palette = quantize(data, 256, { format: 'rgb565' });
    const index = applyPalette(data, palette, 'rgb565');
    gif.writeFrame(index, width, height, { palette, delay, repeat: 0 });
    o.onProgress?.((i + 1) / frames);
    if (i % 4 === 0) await new Promise((r) => setTimeout(r));
  }
  gif.finish();
  return new Blob([gif.bytes()], { type: 'image/gif' });
}

export function canEncodeMp4(): boolean {
  return typeof (globalThis as any).VideoEncoder === 'function';
}

export async function exportVideo(d: Diagram, o: AnimExportOptions): Promise<{ blob: Blob; ext: 'mp4' | 'webm' }> {
  if (canEncodeMp4()) {
    try {
      return { blob: await exportMp4(d, o), ext: 'mp4' };
    } catch (e) {
      if ((e as Error).name === 'AbortError') throw e;
      console.warn('[draw-as-code] MP4 encoding failed, falling back to WebM', e);
    }
  }
  return { blob: await exportWebm(d, o), ext: 'webm' };
}

async function exportMp4(d: Diagram, o: AnimExportOptions): Promise<Blob> {
  const { width, height, frames, svgAt, base } = prepare(d, { ...o, background: true });
  const codecs = ['avc1.640033', 'avc1.640028', 'avc1.4d0028', 'avc1.42001f'];
  let config: VideoEncoderConfig | undefined;
  for (const codec of codecs) {
    const c: VideoEncoderConfig = { codec, width, height, bitrate: Math.min(12e6, width * height * o.fps * 0.15), framerate: o.fps };
    const support = await VideoEncoder.isConfigSupported(c);
    if (support.supported) { config = c; break; }
  }
  if (!config) throw new Error('No supported H.264 configuration');
  const muxer = new Muxer({ target: new ArrayBufferTarget(), video: { codec: 'avc', width, height, frameRate: o.fps }, fastStart: 'in-memory' });
  let error: unknown;
  const encoder = new VideoEncoder({ output: (chunk, meta) => muxer.addVideoChunk(chunk, meta), error: (e) => { error = e; } });
  encoder.configure(config);
  const canvas = document.createElement('canvas');
  const frameUs = 1e6 / o.fps;
  for (let i = 0; i < frames; i++) {
    if (o.signal?.aborted) { encoder.close(); throw new DOMException('Cancelled', 'AbortError'); }
    if (error) throw error;
    const c = await frameCanvas(svgAt(i), width, height, base.width, base.height, canvas);
    const vf = new VideoFrame(c, { timestamp: Math.round(i * frameUs), duration: Math.round(frameUs) });
    encoder.encode(vf, { keyFrame: i % (o.fps * 2) === 0 });
    vf.close();
    o.onProgress?.((i + 1) / frames);
    while (encoder.encodeQueueSize > 8) await new Promise((r) => setTimeout(r, 5));
  }
  await encoder.flush();
  if (error) throw error;
  encoder.close();
  muxer.finalize();
  return new Blob([muxer.target.buffer], { type: 'video/mp4' });
}

/** Fallback: draw frames in real time onto a captured canvas stream. */
async function exportWebm(d: Diagram, o: AnimExportOptions): Promise<Blob> {
  const { width, height, frames, svgAt, base } = prepare(d, { ...o, background: true });
  const view = document.createElement('canvas');
  view.width = width; view.height = height;
  const ctx = view.getContext('2d')!;
  const stream = view.captureStream(o.fps);
  const mime = ['video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm'].find((m) => MediaRecorder.isTypeSupported(m)) ?? 'video/webm';
  const rec = new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: 8e6 });
  const chunks: Blob[] = [];
  rec.ondataavailable = (e) => e.data.size && chunks.push(e.data);
  const done = new Promise<void>((r) => (rec.onstop = () => r()));
  // Pre-render the first frame so the recording doesn't start blank.
  const scratch = document.createElement('canvas');
  ctx.drawImage(await frameCanvas(svgAt(0), width, height, base.width, base.height, scratch), 0, 0);
  rec.start();
  const t0 = performance.now();
  for (let i = 0; i < frames; i++) {
    if (o.signal?.aborted) { rec.stop(); throw new DOMException('Cancelled', 'AbortError'); }
    const c = await frameCanvas(svgAt(i), width, height, base.width, base.height, scratch);
    const due = t0 + (i * 1000) / o.fps;
    const wait = due - performance.now();
    if (wait > 0) await new Promise((r) => setTimeout(r, wait));
    ctx.drawImage(c, 0, 0);
    o.onProgress?.((i + 1) / frames);
  }
  await new Promise((r) => setTimeout(r, 1000 / o.fps));
  rec.stop();
  await done;
  return new Blob(chunks, { type: 'video/webm' });
}
