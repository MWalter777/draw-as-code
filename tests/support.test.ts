import { describe, expect, it } from 'vitest';
import { afterExport, INITIAL, markSupporter, parseState, REMIND_AFTER_EXPORTS, shouldRemind, snooze, SNOOZE_MS } from '../src/support/reminder';
import { hasSupportLinks, safeUrl, supportLinks } from '../src/support/config';

describe('support reminder', () => {
  const now = 1_800_000_000_000;
  const exported = (n: number) => Array.from({ length: n }).reduce<typeof INITIAL>((s) => afterExport(s), INITIAL);

  it('waits for a few successful exports', () => {
    expect(shouldRemind(exported(REMIND_AFTER_EXPORTS - 1), now)).toBe(false);
    expect(shouldRemind(exported(REMIND_AFTER_EXPORTS), now)).toBe(true);
  });

  it('"Not now" keeps it quiet for 30 days', () => {
    const s = snooze(exported(5), now);
    expect(shouldRemind(s, now + SNOOZE_MS - 1)).toBe(false);
    expect(shouldRemind(s, now + SNOOZE_MS)).toBe(true);
  });

  it('never reminds someone who already supports the project', () => {
    expect(shouldRemind(markSupporter(exported(50)), now)).toBe(false);
  });

  it('reads saved state defensively', () => {
    expect(parseState(null)).toEqual(INITIAL);
    expect(parseState('not json')).toEqual(INITIAL);
    expect(parseState('{"exports":"lots","supporter":"yes","snoozedUntil":null}')).toEqual(INITIAL);
    expect(parseState('{"exports":4.7,"supporter":true,"snoozedUntil":5}')).toEqual({ exports: 4, supporter: true, snoozedUntil: 5 });
  });
});

describe('support links', () => {
  it('accepts only https links', () => {
    expect(safeUrl('https://ko-fi.com/me')).toBe('https://ko-fi.com/me');
    expect(safeUrl('  https://paypal.me/me ')).toBe('https://paypal.me/me');
    expect(safeUrl('http://ko-fi.com/me')).toBeUndefined();
    expect(safeUrl('javascript:alert(1)')).toBeUndefined();
    expect(safeUrl('https://user:pass@evil.example')).toBeUndefined();
    expect(safeUrl('ko-fi.com/me')).toBeUndefined();
    expect(safeUrl('')).toBeUndefined();
  });

  it('shows the four main platforms as placeholders until configured, and optional ones only when set', () => {
    const none = supportLinks({});
    expect(none.map((l) => l.id)).toEqual(['patreon', 'kofi', 'bmc', 'paypal']);
    expect(hasSupportLinks(none)).toBe(false);

    const some = supportLinks({ kofi: 'https://ko-fi.com/me', github: 'https://github.com/sponsors/me', paypal: 'nope' });
    expect(some.map((l) => [l.id, Boolean(l.url)])).toEqual([['patreon', false], ['kofi', true], ['bmc', false], ['paypal', false], ['github', true]]);
    expect(hasSupportLinks(some)).toBe(true);
  });
});
