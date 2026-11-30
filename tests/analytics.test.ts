import { describe, expect, it } from 'vitest';
import { bootstrapScript, gaId } from '../src/analytics/ga';

describe('google analytics config', () => {
  it('accepts only GA4 measurement IDs', () => {
    expect(gaId(' G-AB12CD34EF ')).toBe('G-AB12CD34EF');
    expect(gaId(undefined)).toBeUndefined();
    expect(gaId('')).toBeUndefined();
    expect(gaId('UA-12345-1')).toBeUndefined();
    expect(gaId('G-ABC"><script>')).toBeUndefined();
  });

  it('starts with every storage type denied unless cookies were allowed before', () => {
    const js = bootstrapScript('G-AB12CD34EF');
    expect(js.indexOf("gtag('consent','default'")).toBeLessThan(js.indexOf("gtag('config'"));
    expect(js).toContain("analytics_storage:c==='granted'?'granted':'denied'");
    expect(js).toContain("ad_storage:'denied'");
    expect(js).toContain('"G-AB12CD34EF"');
  });
});
