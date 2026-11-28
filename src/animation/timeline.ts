import type { Diagram, Flow, FlowStep, Point, Rect } from '../model/types';
import { DEFAULT_STEP_MS } from '../model/types';
import { findEdge } from '../model/geometry';
import { edgeGeomFor, edgeGeometry, pointAtFraction, type EdgeGeom } from '../render/edgePath';
import type { PacketDraw, PulseDraw } from '../render/primitives';

export const PHASE_GAP = 220;
export const PULSE_MS = 650;
const TAIL = 500;

export interface StepRun { step: FlowStep; index: number; start: number; duration: number; geom?: EdgeGeom; reverse: boolean; from?: Rect; to?: Rect }
export interface Timeline { flow: Flow; runs: StepRun[]; phases: { start: number; end: number; runs: StepRun[] }[]; total: number }

export function buildTimeline(d: Diagram, flow: Flow): Timeline {
  const rects = new Map<string, Rect>(d.nodes.map((n) => [n.id, n]));
  const runs: StepRun[] = [];
  const phases: Timeline['phases'] = [];
  let cursor = 0;
  let current: StepRun[] = [];
  const close = () => {
    if (!current.length) return;
    const start = current[0].start;
    const end = start + Math.max(...current.map((r) => r.duration));
    phases.push({ start, end, runs: current });
    cursor = end + PHASE_GAP;
    current = [];
  };
  flow.steps.forEach((step, index) => {
    if (!step.parallel || index === 0) close();
    const found = findEdge(d, step.from, step.to);
    const geom = found ? edgeGeomFor(d, found.edge, rects) : undefined;
    const from = rects.get(step.from), to = rects.get(step.to);
    const run: StepRun = { step, index, start: cursor, duration: step.duration ?? DEFAULT_STEP_MS, geom, reverse: found?.reverse ?? false, from, to };
    if (!geom && from && to) run.geom = edgeGeometry(from, to); // no edge: fly directly
    runs.push(run);
    current.push(run);
  });
  close();
  const last = phases[phases.length - 1];
  const total = last ? last.end + TAIL : 0;
  return { flow, runs, phases, total };
}

const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

export interface Frame { packets: PacketDraw[]; pulses: PulseDraw[]; activeStep: number; activeEdges: Set<string> }

/** Everything that should be drawn at time t (ms) of a flow. */
export function sampleTimeline(tl: Timeline, t: number): Frame {
  const packets: PacketDraw[] = [];
  const pulses: PulseDraw[] = [];
  const activeEdges = new Set<string>();
  let activeStep = -1;
  const color = tl.flow.color;
  for (const r of tl.runs) {
    const local = t - r.start;
    if (local >= 0 && local <= r.duration && r.geom) {
      activeStep = Math.max(activeStep, r.index);
      activeEdges.add(`${r.step.from}->${r.step.to}`).add(`${r.step.to}->${r.step.from}`);
      const p = ease(local / r.duration);
      const at = (q: number): Point => pointAtFraction(r.geom!, r.reverse ? 1 - q : q);
      const pos = at(p);
      const trail = [1, 2, 3, 4, 5].map((k) => {
        const q = Math.max(0, p - k * 0.03);
        const tp = at(q);
        return { x: round(tp.x), y: round(tp.y), o: 0.5 - k * 0.09 };
      }).filter((_, k) => p - (k + 1) * 0.03 > 0);
      packets.push({ x: round(pos.x), y: round(pos.y), color, label: r.step.label, trail });
      // Source glows as the packet departs.
      if (r.from && local < 260) pulses.push({ rect: r.from, color, intensity: 0.6 * (1 - local / 260) });
    }
    const since = t - (r.start + r.duration);
    if (r.to && since >= 0 && since <= PULSE_MS) {
      pulses.push({ rect: r.to, color, intensity: 1 - since / PULSE_MS });
    }
  }
  return { packets, pulses, activeStep, activeEdges };
}

const round = (n: number) => Math.round(n * 10) / 10;

export interface Caption { step: number; total: number; text: string }

/**
 * Narration for time t: the notes of the latest step group that has started.
 * Returns null when the flow has no notes at all (captions are opt-in per flow).
 */
export function captionAt(tl: Timeline, t: number): Caption | null {
  if (!tl.flow.steps.some((s) => s.note)) return null;
  let idx = -1;
  for (let i = 0; i < tl.phases.length; i++) if (t >= tl.phases[i].start) idx = i;
  if (idx < 0) return null;
  const notes = [...new Set(tl.phases[idx].runs.map((r) => r.step.note).filter((n): n is string => Boolean(n)))];
  return { step: idx + 1, total: tl.phases.length, text: notes.join(' ') };
}
