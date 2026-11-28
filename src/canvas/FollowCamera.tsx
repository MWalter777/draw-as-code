import { useEffect, useMemo, useRef } from 'react';
import { useReactFlow, useStoreApi } from '@xyflow/react';
import { useStore } from '../store/diagram';
import { usePlayback } from '../store/playback';
import { buildTimeline, type Timeline } from '../animation/timeline';
import type { Rect } from '../model/types';

/** Screen space kept free at the bottom for the play bar and its caption. */
const BOTTOM_UI = 150;
const PAD = 90;
const MIN_ZOOM = 0.55;
const MAX_ZOOM = 1.45;
/** Time constant of the camera smoothing (ms): lower = snappier. */
const SMOOTH_MS = 260;

/** Area the camera should frame at time t: the nodes involved in the current step group. */
export function focusRect(tl: Timeline, t: number): Rect | undefined {
  let idx = 0;
  for (let i = 0; i < tl.phases.length; i++) if (t >= tl.phases[i].start) idx = i;
  const rects = (tl.phases[idx]?.runs ?? []).flatMap((r) => [r.from, r.to]).filter((r): r is Rect => Boolean(r));
  if (!rects.length) return undefined;
  const x1 = Math.min(...rects.map((r) => r.x)), y1 = Math.min(...rects.map((r) => r.y));
  const x2 = Math.max(...rects.map((r) => r.x + r.w)), y2 = Math.max(...rects.map((r) => r.y + r.h));
  return { x: x1, y: y1, w: x2 - x1, h: y2 - y1 };
}

/**
 * "Follow the flow": while a flow plays, smoothly zoom and pan so the step that is
 * running stays centred. Turning it off returns to the whole diagram.
 */
export function FollowCamera() {
  const rf = useReactFlow();
  const rfStore = useStoreApi();
  const diagram = useStore((s) => s.diagram);
  const flowId = useStore((s) => s.activeFlowId);
  const follow = usePlayback((s) => s.follow);
  const flow = diagram.flows.find((f) => f.id === flowId);
  const timeline = useMemo(() => (flow ? buildTimeline(diagram, flow) : undefined), [diagram, flow]);
  const tlRef = useRef(timeline);
  tlRef.current = timeline;

  useEffect(() => {
    if (!follow) return;
    let raf = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const dt = Math.min(now - last, 100);
      last = now;
      const pb = usePlayback.getState();
      const tl = tlRef.current;
      // Follow while playing, or while scrubbing / stepping through a paused flow.
      const target = tl && (pb.playing || pb.time > 0) ? focusRect(tl, pb.time) : undefined;
      if (target) {
        const { width: W, height: H } = rfStore.getState();
        const h = Math.max(120, H - BOTTOM_UI);
        const zoom = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, Math.min(W / (target.w + PAD * 2), h / (target.h + PAD * 2))));
        const cx = target.x + target.w / 2, cy = target.y + target.h / 2;
        const goal = { x: W / 2 - cx * zoom, y: h / 2 - cy * zoom, zoom };
        const cur = rf.getViewport();
        const k = 1 - Math.exp(-dt / SMOOTH_MS);
        const next = { x: cur.x + (goal.x - cur.x) * k, y: cur.y + (goal.y - cur.y) * k, zoom: cur.zoom + (goal.zoom - cur.zoom) * k };
        if (Math.abs(next.x - cur.x) + Math.abs(next.y - cur.y) + Math.abs(next.zoom - cur.zoom) * 500 > 0.2) rf.setViewport(next);
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [follow, rf, rfStore]);

  return null;
}
