/**
 * When to show the gentle "support the project" reminder. Pure logic (no browser APIs) so it
 * can be unit tested; the store in src/store/support.ts persists the state in localStorage.
 *
 * Rules: never before the 3rd successful export, never for someone who said they already
 * support the project, and after "Not now" stay quiet for 30 days.
 */

export interface ReminderState {
  /** Successful exports on this device. */
  exports: number;
  /** Epoch ms; no reminder before this. */
  snoozedUntil: number;
  /** The person told us they already support the project. */
  supporter: boolean;
}

export const REMIND_AFTER_EXPORTS = 3;
export const SNOOZE_MS = 30 * 24 * 60 * 60 * 1000;
export const INITIAL: ReminderState = { exports: 0, snoozedUntil: 0, supporter: false };

export function shouldRemind(s: ReminderState, now: number): boolean {
  return !s.supporter && s.exports >= REMIND_AFTER_EXPORTS && now >= s.snoozedUntil;
}

export const afterExport = (s: ReminderState): ReminderState => ({ ...s, exports: s.exports + 1 });
export const snooze = (s: ReminderState, now: number): ReminderState => ({ ...s, snoozedUntil: now + SNOOZE_MS });
export const markSupporter = (s: ReminderState): ReminderState => ({ ...s, supporter: true });

/** Reads saved state defensively: anything malformed falls back to the initial state. */
export function parseState(raw: string | null): ReminderState {
  if (!raw) return INITIAL;
  try {
    const v = JSON.parse(raw) as Partial<ReminderState>;
    return {
      exports: Number.isFinite(v.exports) ? Math.max(0, Math.floor(v.exports as number)) : 0,
      snoozedUntil: Number.isFinite(v.snoozedUntil) ? (v.snoozedUntil as number) : 0,
      supporter: v.supporter === true,
    };
  } catch {
    return INITIAL;
  }
}
