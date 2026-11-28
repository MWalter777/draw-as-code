import { create } from 'zustand';
import type { Frame } from '../animation/timeline';

interface Playback {
  playing: boolean;
  time: number;
  total: number;
  speed: number;
  loop: boolean;
  frame?: Frame;
  /** "from->to" keys of edges currently carrying a packet. */
  activeEdges: Set<string>;
  set: (p: Partial<Omit<Playback, 'set'>>) => void;
}

export const usePlayback = create<Playback>((set) => ({
  playing: false,
  time: 0,
  total: 0,
  speed: 1,
  loop: true,
  frame: undefined,
  activeEdges: new Set(),
  set: (p) => set(p),
}));
