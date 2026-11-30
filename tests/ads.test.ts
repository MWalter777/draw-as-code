import { describe, expect, it } from 'vitest';
import { adsConfig, cspProvider } from '../src/ads/config';

describe('ads config', () => {
  it('is a placeholder until a network is fully configured', () => {
    expect(adsConfig({})).toBeUndefined();
    expect(adsConfig({ provider: 'ethicalads' })).toBeUndefined();
    expect(adsConfig({ provider: 'carbon', carbonServe: 'CK7DT53U' })).toBeUndefined();
    expect(adsConfig({ provider: 'nope', ethicaladsPublisher: 'me' })).toBeUndefined();
    expect(cspProvider({})).toBeUndefined();
  });

  it('accepts each network with well-formed IDs', () => {
    expect(adsConfig({ provider: 'EthicalAds', ethicaladsPublisher: ' draw-as-code ' })).toEqual({ provider: 'ethicalads', publisher: 'draw-as-code' });
    expect(adsConfig({ provider: 'carbon', carbonServe: 'CK7DT53U', carbonPlacement: 'drawascodecom' })).toEqual({ provider: 'carbon', serve: 'CK7DT53U', placement: 'drawascodecom' });
    expect(adsConfig({ provider: 'adsense', adsenseClient: 'ca-pub-1234567890123456', adsenseSlot: '1234567890' })).toEqual({ provider: 'adsense', client: 'ca-pub-1234567890123456', slot: '1234567890' });
  });

  it('rejects IDs that could break out of a URL or attribute', () => {
    expect(adsConfig({ provider: 'ethicalads', ethicaladsPublisher: 'me"><script>' })).toBeUndefined();
    expect(adsConfig({ provider: 'carbon', carbonServe: 'CK7&x=1', carbonPlacement: 'site' })).toBeUndefined();
    expect(adsConfig({ provider: 'adsense', adsenseClient: 'pub-123', adsenseSlot: '123456' })).toBeUndefined();
  });
});

describe('adsenseClient (site verification before approval)', () => {
  it('needs only the publisher ID, not the slot', async () => {
    const { adsenseClient } = await import('../src/ads/config');
    expect(adsenseClient({ provider: 'adsense', adsenseClient: 'ca-pub-1234567890123456' })).toBe('ca-pub-1234567890123456');
    expect(adsConfig({ provider: 'adsense', adsenseClient: 'ca-pub-1234567890123456' })).toBeUndefined();
  });
  it('ignores other networks and malformed IDs', async () => {
    const { adsenseClient } = await import('../src/ads/config');
    expect(adsenseClient({ provider: 'carbon', adsenseClient: 'ca-pub-1234567890123456' })).toBeUndefined();
    expect(adsenseClient({ provider: 'adsense', adsenseClient: 'pub-123' })).toBeUndefined();
  });
});
