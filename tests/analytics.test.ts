import { describe, expect, it } from 'vitest';
import { bootstrapScript, gaId, googleTag, gtmId, tagScriptUrl } from '../src/analytics/ga';

describe('google analytics config', () => {
  it('accepts only GA4 measurement IDs', () => {
    expect(gaId(' G-AB12CD34EF ')).toBe('G-AB12CD34EF');
    expect(gaId(undefined)).toBeUndefined();
    expect(gaId('')).toBeUndefined();
    expect(gaId('UA-12345-1')).toBeUndefined();
    expect(gaId('G-ABC"><script>')).toBeUndefined();
  });

  it('starts with every storage type denied unless cookies were allowed before', () => {
    const js = bootstrapScript({ kind: 'ga', id: 'G-AB12CD34EF' });
    expect(js.indexOf("gtag('consent','default'")).toBeLessThan(js.indexOf("gtag('config'"));
    expect(js).toContain("analytics_storage:c==='granted'?'granted':'denied'");
    expect(js).toContain("ad_storage:'denied'");
    expect(js).toContain('"G-AB12CD34EF"');
  });
});

describe('google tag manager', () => {
  it('accepts only container IDs, and wins over a GA4 ID', () => {
    expect(gtmId('GTM-AB12CD3')).toBe('GTM-AB12CD3');
    expect(gtmId('G-AB12CD34EF')).toBeUndefined();
    expect(gtmId('GTM-12"><x')).toBeUndefined();
    expect(googleTag('GTM-AB12CD3', 'G-AB12CD34EF')).toEqual({ kind: 'gtm', id: 'GTM-AB12CD3' });
    expect(googleTag('', 'G-AB12CD34EF')).toEqual({ kind: 'ga', id: 'G-AB12CD34EF' });
    expect(googleTag('', '')).toBeUndefined();
  });

  it('sets consent defaults before starting the container', () => {
    const tag = { kind: 'gtm', id: 'GTM-AB12CD3' } as const;
    const js = bootstrapScript(tag);
    expect(js.indexOf("gtag('consent','default'")).toBeLessThan(js.indexOf("'gtm.start'"));
    expect(js).not.toContain("gtag('config'");
    expect(tagScriptUrl(tag)).toBe('https://www.googletagmanager.com/gtm.js?id=GTM-AB12CD3');
  });
});
