import { describe, expect, it } from 'vitest';
import { isPrivateSource, shareLinkFor } from '../src/cloud/shareLink';

const doc = (o: Partial<{ role: 'owner' | 'editor' | 'viewer' | 'reader'; exists: boolean }> = {}) =>
  ({ id: 'd1', projectId: 'p1', role: o.role ?? 'owner', exists: o.exists ?? true });

describe('copy share link', () => {
  it('diagrams kept in the browser keep the snapshot link', () => {
    expect(shareLinkFor(null, undefined, 'https://x.test')).toEqual({ kind: 'snapshot' });
  });

  it('saved diagrams never put their content in the link: private ones need access', () => {
    expect(shareLinkFor(doc(), 'private', 'https://x.test')).toEqual({ kind: 'cloud', url: 'https://x.test/app?d=d1', visibility: 'private' });
    expect(shareLinkFor(doc(), 'public', 'https://x.test')).toMatchObject({ kind: 'cloud', visibility: 'public' });
    expect(shareLinkFor(doc({ role: 'reader' }), undefined, 'https://x.test')).toMatchObject({ kind: 'cloud', visibility: 'public' });
    expect(shareLinkFor(doc({ role: 'viewer' }), undefined, 'https://x.test')).toMatchObject({ kind: 'cloud', visibility: 'private' });
  });

  it('a cloud diagram not on the server yet gets no link (never a snapshot)', () => {
    expect(shareLinkFor(doc({ exists: false }), 'private', 'https://x.test')).toEqual({ kind: 'not_saved' });
  });
});

describe('copies of private diagrams', () => {
  it('a copy from a private project (or one shared with you) needs a chosen destination', () => {
    expect(isPrivateSource(doc(), 'private')).toBe(true);
    expect(isPrivateSource(doc({ role: 'viewer' }), undefined)).toBe(true);
    expect(isPrivateSource(doc(), 'public')).toBe(false);
    expect(isPrivateSource(doc({ role: 'reader' }), undefined)).toBe(false);
    expect(isPrivateSource(null, undefined)).toBe(false);
  });
});
