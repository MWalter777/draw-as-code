import { create } from 'zustand';
import type { Frame } from '../animation/timeline';

interface Playback {
  playing: boolean;
  time: number;
  total: number;
  speed: number;
  loop: boolean;
  /** Camera follows the data while the flow plays. */
  follow: boolean;
  /** Show node comment bubbles while the flow plays. */
  comments: boolean;
  frame?: Frame;
  /** "from->to" keys of edges currently carrying a packet. */
  activeEdges: Set<string>;
  set: (p: Partial<Omit<Playback, 'set'>>) => void;
}

const FOLLOW_KEY = 'dac:follow';
/** Remembered choice; by default follow is on for phones, where the whole diagram is too small to read. */
function readFollow(): boolean {
  try {
    const v = localStorage.getItem(FOLLOW_KEY);
    if (v !== null) return v === '1';
    return typeof window !== 'undefined' && window.matchMedia('(max-width: 640px)').matches;
  } catch { return false; }
}

/** Turn "follow the flow" on or off (remembered per browser). `fitAll` zooms back out afterwards. */
export function setFollow(on: boolean, fitAll?: () => void) {
  usePlayback.getState().set({ follow: on });
  try { localStorage.setItem(FOLLOW_KEY, on ? '1' : '0'); } catch { /* storage unavailable */ }
  if (!on) fitAll?.();
}

export const usePlayback = create<Playback>((set) => ({
  playing: false,
  time: 0,
  total: 0,
  speed: 1,
  loop: true,
  follow: readFollow(),
  comments: true,
  frame: undefined,
  activeEdges: new Set(),
  set: (p) => set(p),
}));
