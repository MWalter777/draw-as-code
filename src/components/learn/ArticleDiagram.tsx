'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Pause, Play, RotateCcw, SkipBack, SkipForward } from 'lucide-react';
import type { Diagram, Rect } from '../../model/types';
import { buildTimeline, captionAt, commentsAt, sampleTimeline, type Caption } from '../../animation/timeline';
import { packetMarkup, pulseMarkup } from '../../render/primitives';
import { commentBubbleMarkup } from '../../render/svg';
import { PALETTES } from '../../render/theme';
import { trackOnce } from '../../analytics/events';
import { Boundary } from '../errors/Boundary';

/**
 * A diagram inside an article. The static picture is server-rendered (`base`), so the content is
 * in the HTML and costs no layout shift; this component only adds the moving packets, the caption
 * and the player controls. Animation starts when the diagram scrolls into view, stops when it
 * leaves, and never autoplays for people who prefer reduced motion.
 */
export type PlayerLabels = { controls: string; prev: string; next: string; play: string; pause: string; replay: string; step: string };
const EN_LABELS: PlayerLabels = { controls: 'Animation controls', prev: 'Previous step', next: 'Next step', play: 'Play animation', pause: 'Pause animation', replay: 'Replay from the start', step: 'Step ' };
type Props = { id: string; slug: string; diagram: Diagram; base: string; frame: Rect; title: string; labels?: PlayerLabels };

export function ArticleDiagram(props: Props) {
  const still = (
    <div className="lp-live">
      <div className="relative [&>svg]:h-full [&>svg]:w-full" style={{ aspectRatio: `${props.frame.w} / ${props.frame.h}` }} dangerouslySetInnerHTML={{ __html: props.base }} />
    </div>
  );
  return <Boundary name="article diagram" fallback={still}><Player {...props} /></Boundary>;
}

function Player({ id, slug, diagram, base, frame, title, labels: L = EN_LABELS }: Props) {
  const flow = diagram.flows[0];
  const tl = useMemo(() => (flow ? buildTimeline(diagram, flow) : undefined), [diagram, flow]);
  const overlay = useRef<SVGGElement>(null);
  const box = useRef<HTMLDivElement>(null);
  const t = useRef(1);
  const [playing, setPlaying] = useState(false);
  const [caption, setCaption] = useState<Caption | null>(tl ? captionAt(tl, 1) : null);
  const userPaused = useRef(false);

  const draw = useCallback((time: number) => {
    if (!tl || !flow) return;
    const fr = sampleTimeline(tl, time);
    const bubbles = commentsAt(diagram, tl, time).map((c) => commentBubbleMarkup(c, flow.color, PALETTES.light)).join('');
    if (overlay.current) overlay.current.innerHTML = fr.pulses.map(pulseMarkup).join('') + fr.packets.map(packetMarkup).join('') + bubbles;
    setCaption((prev) => {
      const c = captionAt(tl, time);
      return c && prev && c.step === prev.step && c.text === prev.text ? prev : c;
    });
  }, [tl, flow, diagram]);

  // Autoplay while visible (unless reduced motion or the reader paused it).
  useEffect(() => {
    if (!tl) return;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduced) { userPaused.current = true; draw(tl.phases[0] ? (tl.phases[0].start + tl.phases[0].end) / 2 : 1); }
    const io = new IntersectionObserver(([e]) => {
      if (userPaused.current) return;
      setPlaying(e.isIntersecting);
    }, { threshold: 0.35 });
    if (box.current) io.observe(box.current);
    return () => io.disconnect();
  }, [tl, draw]);

  useEffect(() => {
    if (!playing || !tl) return;
    let raf = 0;
    let last = performance.now();
    const tick = (now: number) => {
      t.current += Math.min(now - last, 100);
      last = now;
      if (t.current > tl.total + 900) t.current = 1;
      draw(Math.min(t.current, tl.total));
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [playing, tl, draw]);

  if (!tl || !flow) {
    return (
      <div className="lp-live">
        <div className="relative [&>svg]:h-full [&>svg]:w-full" style={{ aspectRatio: `${frame.w} / ${frame.h}` }} dangerouslySetInnerHTML={{ __html: base }} />
      </div>
    );
  }

  const interacted = (action: string) => trackOnce(`learn:${slug}:${id}:${action}`, 'article_diagram_interacted', { article_slug: slug, diagram_type: id, interaction_type: action });

  const toggle = () => {
    userPaused.current = playing;
    setPlaying(!playing);
    interacted(playing ? 'pause' : 'play');
  };
  const replay = () => {
    userPaused.current = false;
    t.current = 1;
    draw(1);
    setPlaying(true);
    interacted('replay');
  };
  /** Jump to the middle of a step and hold it there, so the reader can study it. */
  const step = (dir: 1 | -1) => {
    const phases = tl.phases;
    if (!phases.length) return;
    const cur = phases.findIndex((p) => t.current < p.end);
    const at = cur === -1 ? phases.length - 1 : cur;
    const next = Math.min(phases.length - 1, Math.max(0, at + dir));
    const p = phases[next];
    t.current = p.start + (p.end - p.start) * 0.6;
    userPaused.current = true;
    setPlaying(false);
    draw(t.current);
    interacted(dir === 1 ? 'step_next' : 'step_prev');
  };

  const viewBox = `${frame.x} ${frame.y} ${frame.w} ${frame.h}`;
  return (
    <div ref={box} className="lp-live" data-testid={`article-diagram-${id}`}>
      {/* Tall layouts are capped at ~560 px high so one diagram never fills several screens. */}
      <div className="relative mx-auto" role="img" aria-label={title} style={{ aspectRatio: `${frame.w} / ${frame.h}`, maxWidth: `max(280px, ${Math.round((560 * frame.w) / frame.h)}px)` }}>
        <div className="absolute inset-0 [&>svg]:h-full [&>svg]:w-full" dangerouslySetInnerHTML={{ __html: base }} />
        <svg className="absolute inset-0 h-full w-full overflow-visible" viewBox={viewBox} aria-hidden>
          <g ref={overlay} />
        </svg>
      </div>
      <div className="lr-player">
        <div className="flex items-center gap-1" role="group" aria-label={`${L.controls}: ${title}`}>
          <button type="button" className="lr-ctl" onClick={() => step(-1)} aria-label={L.prev} data-testid="dg-prev"><SkipBack size={15} /></button>
          <button type="button" className="lr-ctl lr-ctl-main" onClick={toggle} aria-label={playing ? L.pause : L.play} aria-pressed={playing} data-testid="dg-play">
            {playing ? <Pause size={15} /> : <Play size={15} fill="currentColor" />}
          </button>
          <button type="button" className="lr-ctl" onClick={() => step(1)} aria-label={L.next} data-testid="dg-next"><SkipForward size={15} /></button>
          <button type="button" className="lr-ctl" onClick={replay} aria-label={L.replay} data-testid="dg-replay"><RotateCcw size={15} /></button>
        </div>
        <div className="lp-live-caption !m-0 min-w-0 flex-1" style={{ ['--c' as string]: flow.color }} aria-live="polite">
          {caption && <span className="lp-live-step">{`${L.step}${caption.step}/${caption.total}`}</span>}
          <span key={caption?.step} className="lp-live-text">{caption?.text || flow.name}</span>
        </div>
      </div>
    </div>
  );
}
