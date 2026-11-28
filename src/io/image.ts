import type { Diagram } from '../model/types';
import { renderToSvg, type RenderOptions } from '../render/svg';

export function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

export function slug(name: string) {
  return name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'diagram';
}

export function exportSvgBlob(d: Diagram, o: RenderOptions): Blob {
  const { svg } = renderToSvg(d, o);
  return new Blob([`<?xml version="1.0" encoding="UTF-8"?>\n${svg}`], { type: 'image/svg+xml' });
}

/** Rasterise an SVG string onto a canvas. */
export async function svgToCanvas(svg: string, width: number, height: number, scale: number, canvas?: HTMLCanvasElement): Promise<HTMLCanvasElement> {
  const img = await loadSvgImage(svg);
  const c = canvas ?? document.createElement('canvas');
  c.width = Math.round(width * scale);
  c.height = Math.round(height * scale);
  const ctx = c.getContext('2d', { willReadFrequently: true })!;
  ctx.clearRect(0, 0, c.width, c.height);
  ctx.drawImage(img, 0, 0, c.width, c.height);
  return c;
}

export function loadSvgImage(svg: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.decoding = 'async';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Could not rasterise SVG'));
    img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
  });
}

export async function exportPngBlob(d: Diagram, o: RenderOptions & { scale?: number }): Promise<Blob> {
  const { svg, width, height } = renderToSvg(d, o);
  const canvas = await svgToCanvas(svg, width, height, o.scale ?? 2);
  return new Promise((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('PNG encoding failed'))), 'image/png'));
}

export async function copyPngToClipboard(d: Diagram, o: RenderOptions & { scale?: number }) {
  const blob = await exportPngBlob(d, o);
  await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
}
