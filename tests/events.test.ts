import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { EVENTS, bucket, pageType, sanitizeParams, setSink, stripUrl, trackEvent, trackOnce } from '../src/analytics/events';
import { clickParams, installClickTracking, resetPageTracking, trackPageView } from '../src/analytics/autotrack';
import { bootstrapScript } from '../src/analytics/ga';

let sent: { name: string; params: Record<string, unknown> }[] = [];
beforeEach(() => {
  sent = [];
  setSink((name, params) => { sent.push({ name, params }); return 'sent'; });
  sessionStorage.clear();
  document.body.innerHTML = '';
});
afterEach(() => setSink(undefined));

describe('event taxonomy', () => {
  it('uses GA4-safe names, without duplicates', () => {
    for (const e of EVENTS) expect(e).toMatch(/^[a-z][a-z0-9_]{1,39}$/);
    expect(new Set(EVENTS).size).toBe(EVENTS.length);
  });
});

describe('sanitizeParams', () => {
  it('drops unknown keys, empty values and non-finite numbers', () => {
    expect(sanitizeParams({ format: 'png', dsl: 'a -> b', prompt: 'secret', count: NaN, status: '' } as never)).toEqual({ format: 'png' });
  });
  it('redacts e-mail addresses and truncates long text', () => {
    expect(sanitizeParams({ element_text: 'write to me@example.com' }).element_text).toBe('[redacted]');
    expect(String(sanitizeParams({ element_text: 'x'.repeat(300) }).element_text)).toHaveLength(100);
  });
  it('removes query strings and fragments from URLs (share links carry the diagram)', () => {
    expect(sanitizeParams({ page_location: 'https://drawascode.com/app?template=x#share=abc' }).page_location).toBe('https://drawascode.com/app');
    expect(stripUrl('https://a.com/p?q=1#h')).toBe('https://a.com/p');
  });
});

describe('trackEvent', () => {
  it('sends with page context, and drops an identical event right after', () => {
    expect(trackEvent('export_started', { format: 'svg' })).toBe('sent');
    expect(trackEvent('export_started', { format: 'svg' })).toBe('duplicate');
    expect(trackEvent('export_started', { format: 'png' })).toBe('sent');
    expect(sent).toHaveLength(2);
    expect(sent[0].params).toMatchObject({ format: 'svg', page_path: '/' });
  });
  it('rejects names outside the taxonomy', () => {
    expect(trackEvent('made_up' as never)).toBe('unknown-event');
    expect(sent).toHaveLength(0);
  });
  it('trackOnce sends once per key and tab', () => {
    trackOnce('k1', 'diagram_edited'); trackOnce('k1', 'diagram_edited'); trackOnce('k2', 'diagram_edited', { origin: 'panel' });
    expect(sent.map((s) => s.name)).toEqual(['diagram_edited', 'diagram_edited']);
  });
  it('buckets counts', () => {
    expect([0, 3, 9, 40, 99].map(bucket)).toEqual(['0', '1-5', '6-15', '16-50', '51+']);
  });
});

describe('page views', () => {
  it('classifies pages in both languages', () => {
    expect(pageType('/home')).toBe('landing');
    expect(pageType('/es/home')).toBe('landing');
    // The base URL is the studio for signed-in users (guests are redirected to /home).
    expect(pageType('/')).toBe('editor');
    expect(pageType('/es/diagrams/bpmn')).toBe('diagram_type');
    expect(pageType('/templates/saga')).toBe('template');
    expect(pageType('/app')).toBe('editor');
  });
  it('sends one page_view per path change, plus landing_page_view once per session', () => {
    resetPageTracking();
    trackPageView('/');
    trackPageView('/');
    trackPageView('/diagrams');
    const names = sent.map((s) => s.name);
    expect(names.filter((n) => n === 'page_view')).toHaveLength(2);
    expect(names.filter((n) => n === 'landing_page_view')).toHaveLength(1);
    expect(sent.find((s) => s.name === 'page_view' && s.params.page_type === 'diagram_types')?.params.page_referrer).toBe(`${location.origin}/`);
  });
  it('the GA4 config never sends its own page_view', () => {
    expect(bootstrapScript({ kind: 'ga', id: 'G-AB12CD34EF' })).toContain('send_page_view:false');
  });
});

describe('click tracking', () => {
  it('tracks only marked elements, with their id and section', () => {
    const off = installClickTracking();
    document.body.innerHTML = `
      <section data-track-section="hero">
        <a href="/app" data-track="primary_cta_clicked" data-track-id="hero_cta"><span id="inner">Start drawing</span></a>
        <button id="plain">Not tracked</button>
        <input id="field" value="typed secret" />
      </section>`;
    document.querySelector('a')!.addEventListener('click', (e) => e.preventDefault());
    (document.getElementById('inner') as HTMLElement).click();
    (document.getElementById('plain') as HTMLElement).click();
    (document.getElementById('field') as HTMLElement).click();
    off();
    expect(sent).toHaveLength(1);
    expect(sent[0]).toMatchObject({ name: 'primary_cta_clicked', params: { element_id: 'hero_cta', section: 'hero', destination: '/app', element_text: 'Start drawing' } });
    expect(JSON.stringify(sent)).not.toContain('typed secret');
  });
  it('outbound links report the host only; FAQ counts openings only', () => {
    const off = installClickTracking();
    document.body.innerHTML = `
      <a id="out" href="https://ko-fi.com/someone?ref=abc">Ko-fi</a>
      <details id="d"><summary data-track="faq_opened" data-track-id="faq_1">Q?</summary><p>A</p></details>`;
    const out = document.getElementById('out') as HTMLAnchorElement;
    out.addEventListener('click', (e) => e.preventDefault());
    out.click();
    const summary = document.querySelector('summary') as HTMLElement;
    summary.click(); // opens
    (document.getElementById('d') as HTMLDetailsElement).open = true;
    summary.click(); // closes: not counted
    off();
    expect(sent.map((s) => s.name)).toEqual(['outbound_link_click', 'faq_opened']);
    expect(sent[0].params.destination).toBe('ko-fi.com');
  });
  it('clickParams uses data-track-text instead of visible text when given', () => {
    document.body.innerHTML = '<a href="/x" data-track="template_card_clicked" data-track-text="saga">Long card text</a>';
    expect(clickParams(document.querySelector('a') as HTMLElement).element_text).toBe('saga');
  });
});
