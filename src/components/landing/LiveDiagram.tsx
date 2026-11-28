'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import type { Diagram, Rect } from '../../model/types';
import { buildTimeline, captionAt, commentsAt, sampleTimeline, type Caption } from '../../animation/timeline';
import { packetMarkup, pulseMarkup } from '../../render/primitives';
import { commentBubbleMarkup } from '../../render/svg';
import { PALETTES } from '../../render/theme';
import { detectLocale, isLocale, translate, type Locale } from '../../i18n';

/**
 * Animated preview for the landing page: the static diagram is rendered on the server,
 * this component only draws packets, pulses and comment bubbles on top, plus the caption.
 */
export function LiveDiagram({ diagram, base, frame, locale = 'en' }: { diagram: Diagram; base: string; frame: Rect; locale?: Locale }) {
  const flow = diagram.flows[0];
  const tl = useMemo(() => (flow ? buildTimeline(diagram, flow) : undefined), [diagram, flow]);
  const overlay = useRef<SVGGElement>(null);
  const box = useRef<HTMLDivElement>(null);
  const [caption, setCaption] = useState<Caption | null>(tl ? captionAt(tl, 1) : null);

  useEffect(() => {
    if (!tl || !flow) return;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const p = PALETTES.light;
    let visible = true;
    const io = new IntersectionObserver(([e]) => { visible = e.isIntersecting; });
    if (box.current) io.observe(box.current);
    let raf = 0;
    let t = 1;
    let last = performance.now();
    let lastStep = -1;
    const draw = (time: number) => {
      const fr = sampleTimeline(tl, time);
      const bubbles = commentsAt(diagram, tl, time).map((c) => commentBubbleMarkup(c, flow.color, p)).join('');
      if (overlay.current) overlay.current.innerHTML = fr.pulses.map(pulseMarkup).join('') + fr.packets.map(packetMarkup).join('') + bubbles;
      const c = captionAt(tl, time);
      if (c && c.step !== lastStep) { lastStep = c.step; setCaption(c); }
    };
    if (reduced) { draw(tl.phases[0] ? tl.phases[0].end - 1 : 1); return () => io.disconnect(); }
    const tick = (now: number) => {
      const dt = Math.min(now - last, 100);
      last = now;
      if (visible) {
        t += dt;
        if (t > tl.total + 600) { t = 1; lastStep = -1; }
        draw(Math.min(t, tl.total));
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => { cancelAnimationFrame(raf); io.disconnect(); };
  }, [tl, flow, diagram]);

  const viewBox = `${frame.x} ${frame.y} ${frame.w} ${frame.h}`;
  return (
    <div ref={box} className="lp-live" data-testid="live-diagram">
      <div className="relative" style={{ aspectRatio: `${frame.w} / ${frame.h}` }}>
        <div className="absolute inset-0 [&>svg]:h-full [&>svg]:w-full" dangerouslySetInnerHTML={{ __html: base }} />
        <svg className="absolute inset-0 h-full w-full overflow-visible" viewBox={viewBox} aria-hidden>
          <g ref={overlay} />
        </svg>
      </div>
      {caption && flow && (
        <div className="lp-live-caption" style={{ ['--c' as string]: flow.color }} aria-live="polite">
          <span className="lp-live-step">{translate(locale, 'play.step', { n: caption.step, total: caption.total })}</span>
          <span key={caption.step} className="lp-live-text">{caption.text}</span>
        </div>
      )}
    </div>
  );
}

/** Old share links pointed at "/#share=…": forward them to the studio. */
export function ShareRedirect({ lang = 'en' }: { lang?: Locale }) {
  useEffect(() => {
    document.documentElement.lang = lang;
    // Language: an explicit ?lang= (from the language links) wins and is remembered; otherwise
    // send the visitor to the landing page in their saved or browser language.
    let saved: string | null = null;
    try { saved = localStorage.getItem('dac:lang'); } catch { /* storage blocked */ }
    const asked = new URLSearchParams(location.search).get('lang');
    const want = isLocale(asked) ? asked : isLocale(saved) ? saved : detectLocale(navigator.languages ?? [navigator.language]);
    if (want !== lang && !isLocale(asked)) { location.replace(`${want === 'en' ? '/' : `/${want}`}${location.hash}`); return; }
    try { localStorage.setItem('dac:lang', lang); } catch { /* storage blocked */ }
    if (/[#&]share=/.test(location.hash)) { location.replace(`/app${location.hash}`); return; }
    // Warm up the studio while the visitor reads, so "Open the studio" is near-instant.
    const warm = () => { void import('../Studio'); };
    const w = window as Window & { requestIdleCallback?: (cb: () => void) => number };
    const id = w.requestIdleCallback ? w.requestIdleCallback(warm) : window.setTimeout(warm, 1500);
    return () => { if (!w.requestIdleCallback) clearTimeout(id); };
  }, [lang]);
  return null;
}
