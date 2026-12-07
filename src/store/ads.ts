'use client';
import { create } from 'zustand';
import { trackEvent } from '../analytics/events';

/** The visitor's choice to show ads (off unless they turn it on). Remembered per browser. */
const KEY = 'dac:ads';

function read(): boolean {
  try { return typeof window !== 'undefined' && localStorage.getItem(KEY) === 'on'; } catch { return false; }
}

interface AdsStore {
  enabled: boolean;
  setEnabled: (on: boolean) => void;
  /** Reads the saved choice. Called after mount so server and first client render agree (off). */
  hydrate: () => void;
}

export const useAds = create<AdsStore>((set) => ({
  enabled: false,
  hydrate: () => { if (read()) set({ enabled: true }); },
  setEnabled: (on) => {
    try { if (on) localStorage.setItem(KEY, 'on'); else localStorage.removeItem(KEY); } catch { /* not remembered */ }
    set({ enabled: on });
    trackEvent('ads_toggled', { status: on ? 'on' : 'off' });
  },
}));
