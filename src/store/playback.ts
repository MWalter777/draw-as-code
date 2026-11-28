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
  frame?: Frame;
  /** "from->to" keys of edges currently carrying a packet. */
  activeEdges: Set<string>;
  set: (p: Partial<Omit<Playback, 'set'>>) => void;
}

const FOLLOW_KEY = 'dac:follow';
function readFollow(): boolean {
  try { return localStorage.getItem(FOLLOW_KEY) === '1'; } catch { return false; }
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
  frame: undefined,
  activeEdges: new Set(),
  set: (p) => set(p),
}));
