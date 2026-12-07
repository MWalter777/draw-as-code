import { useEffect, useMemo, useRef } from 'react';
import { ViewportPortal } from '@xyflow/react';
import { useStore } from '../store/diagram';
import { usePlayback } from '../store/playback';
import { buildTimeline, commentsAt, sampleTimeline } from '../animation/timeline';
import { commentBubbleMarkup } from '../render/svg';
import { PALETTES } from '../render/theme';
import { packetMarkup, pulseMarkup } from '../render/primitives';

/** Drives the playback clock and draws packets on top of the canvas (in flow coordinates). */
export function FlowOverlay() {
  const diagram = useStore((s) => s.diagram);
  const flowId = useStore((s) => s.activeFlowId);
  const theme = useStore((s) => s.theme);
  const showComments = usePlayback((s) => s.comments);
  const flow = diagram.flows.find((f) => f.id === flowId);
  const timeline = useMemo(() => (flow ? buildTimeline(diagram, flow) : undefined), [diagram, flow]);
  const svgRef = useRef<SVGGElement>(null);
  const tlRef = useRef(timeline);
  tlRef.current = timeline;

  // Keep total duration in the playback store.
  useEffect(() => {
    const pb = usePlayback.getState();
    const total = timeline?.total ?? 0;
    pb.set({ total, time: Math.min(pb.time, total) });
  }, [timeline]);

  // Reset when the flow changes.
  useEffect(() => {
    usePlayback.getState().set({ time: 0, playing: false, activeEdges: new Set() });
  }, [flowId]);

  // Clock: advance time while playing.
  useEffect(() => {
    let raf = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const pb = usePlayback.getState();
      const dt = now - last;
      last = now;
      if (pb.playing && tlRef.current) {
        let t = pb.time + dt * pb.speed;
        const total = tlRef.current.total;
        if (total <= 0) { pb.set({ playing: false, time: 0 }); raf = requestAnimationFrame(tick); return; }
        if (t >= total) {
          if (pb.loop) t = t % Math.max(total, 1);
          else { t = total; pb.set({ playing: false }); }
        }
        pb.set({ time: t });
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, []);

  // Draw: subscribe to time changes without re-rendering React.
  useEffect(() => {
    const draw = (time: number) => {
      const el = svgRef.current;
      const tl = tlRef.current;
      if (!el) return;
      if (!tl || time <= 0) { el.innerHTML = ''; setActive(new Set()); return; }
      const fr = sampleTimeline(tl, time);
      const bubbles = showComments ? commentsAt(diagram, tl, time).map((c) => commentBubbleMarkup(c, tl.flow.color, PALETTES[theme])).join('') : '';
      el.innerHTML = fr.pulses.map(pulseMarkup).join('') + fr.packets.map(packetMarkup).join('') + bubbles;
      setActive(fr.activeEdges);
    };
    const setActive = (next: Set<string>) => {
      const cur = usePlayback.getState().activeEdges;
      if (cur.size === next.size && [...next].every((k) => cur.has(k))) return;
      usePlayback.getState().set({ activeEdges: next });
    };
    draw(usePlayback.getState().time);
    let lastTime = -1;
    return usePlayback.subscribe((s) => {
      if (s.time !== lastTime) { lastTime = s.time; draw(s.time); }
    });
  }, [timeline, diagram, theme, showComments]);

  return (
    <ViewportPortal>
      <svg className="dac-overlay" width={1} height={1} style={{ position: 'absolute', left: 0, top: 0, overflow: 'visible', pointerEvents: 'none', zIndex: 1000 }}>
        <g ref={svgRef} />
      </svg>
    </ViewportPortal>
  );
}
