'use client';
import { create } from 'zustand';
import { afterExport, INITIAL, markSupporter, parseState, shouldRemind, snooze, type ReminderState } from '../support/reminder';

const KEY = 'dac:support';

function load(): ReminderState {
  try { return parseState(localStorage.getItem(KEY)); } catch { return INITIAL; }
}
function save(s: ReminderState) {
  try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* private mode: reminders just aren't remembered */ }
}

interface SupportStore {
  /** The support dialog is open. */
  open: boolean;
  /** The small reminder card is showing. */
  nudge: boolean;
  openDialog: () => void;
  close: () => void;
  /** Call after every successful export; may show the reminder. */
  noteExport: () => void;
  /** "Not now": hide the reminder for a while. */
  dismissNudge: () => void;
  /** "I already support it": never remind again on this device. */
  iSupport: () => void;
}

export const useSupport = create<SupportStore>((set) => ({
  open: false,
  nudge: false,
  // Opening the dialog counts as having seen the reminder, so it stays quiet for a while too.
  openDialog: () => {
    save(snooze(load(), Date.now()));
    set({ open: true, nudge: false });
  },
  close: () => set({ open: false }),
  noteExport: () => {
    const next = afterExport(load());
    save(next);
    if (shouldRemind(next, Date.now())) set({ nudge: true });
  },
  dismissNudge: () => {
    save(snooze(load(), Date.now()));
    set({ nudge: false });
  },
  iSupport: () => {
    save(markSupporter(load()));
    set({ nudge: false, open: false });
  },
}));
