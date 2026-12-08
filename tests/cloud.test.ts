import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { isAdmin } from '../src/server/admin';
import { safeNext } from '../src/cloud/redirect';
import { cleanColor, sanitizeDiagram, stableJson } from '../src/cloud/sanitize';
import { readJson } from '../src/server/cloud-api';
import { fromDb } from '../src/infrastructure/supabase/errors';
import { validateDiagramContent as diagramContent } from '../src/modules/diagrams/use-cases';
import { MAX_DIAGRAM_BYTES, serializedBytes, diagramLimit, GUEST_DIAGRAM_LIMIT } from '../src/cloud/limits';
import { CLOUD_TEXT } from '../src/i18n/cloud';
import { classify } from '../src/cloud/client';
import { renderToSvg } from '../src/render/svg';
import { emptyDiagram } from '../src/model/types';
import { isPrivatePath, reportPath } from '../src/analytics/events';

describe('admin access', () => {
  const verified = { email: 'Owner@Example.com', email_confirmed_at: '2026-01-01T00:00:00Z' };
  it('matches the configured email case-insensitively', () => {
    expect(isAdmin(verified, 'owner@example.com')).toBe(true);
    expect(isAdmin(verified, '  OWNER@EXAMPLE.COM ')).toBe(true);
  });
  it('requires a verified email', () => {
    expect(isAdmin({ ...verified, email_confirmed_at: undefined }, 'owner@example.com')).toBe(false);
  });
  it('denies everyone when ADMIN_EMAIL is missing or empty', () => {
    expect(isAdmin(verified, undefined)).toBe(false);
    expect(isAdmin(verified, '')).toBe(false);
    expect(isAdmin(verified, '   ')).toBe(false);
  });
  it('denies other users and anonymous visitors', () => {
    expect(isAdmin({ ...verified, email: 'someone@example.com' }, 'owner@example.com')).toBe(false);
    expect(isAdmin({ ...verified, email: 'owner@example.com.evil.test' }, 'owner@example.com')).toBe(false);
    expect(isAdmin(null, 'owner@example.com')).toBe(false);
  });
});

describe('sign-in redirects', () => {
  it('only allow paths on this site', () => {
    expect(safeNext('/app?signed_in=1')).toBe('/app?signed_in=1');
    expect(safeNext('/invite/abc')).toBe('/invite/abc');
    expect(safeNext('https://evil.test')).toBe('/app');
    expect(safeNext('//evil.test')).toBe('/app');
    expect(safeNext('/\\evil.test')).toBe('/app');
    expect(safeNext(null)).toBe('/app');
    expect(safeNext('/app\r\nSet-Cookie: x')).toBe('/app');
  });
});

describe('diagram limits and size', () => {
  it('Default holds 5, other projects 3', () => {
    expect(diagramLimit(true)).toBe(5);
    expect(diagramLimit(false)).toBe(3);
    expect(GUEST_DIAGRAM_LIMIT).toBe(5);
  });

  it('measures UTF-8 bytes of the stored JSON on the server, not characters', () => {
    const d = { ...emptyDiagram('é'), nodes: [{ id: 'a', kind: 'box' as const, label: 'é'.repeat(10), x: 0, y: 0, w: 1, h: 1 }] };
    expect(serializedBytes(d)).toBe(new TextEncoder().encode(JSON.stringify(d)).length);
    expect(serializedBytes(d)).toBeGreaterThan(JSON.stringify(d).length);
  });

  it('rejects a diagram over 2 MiB with a clear error, and never truncates it', () => {
    const big = { ...emptyDiagram('Big'), nodes: [{ id: 'a', kind: 'box', label: 'x', comment: 'y'.repeat(3999), x: 0, y: 0, w: 1, h: 1 }] };
    big.nodes = Array.from({ length: 600 }, (_, i) => ({ ...big.nodes[0], id: `n${i}` }));
    try {
      diagramContent(big, '00000000-0000-4000-8000-000000000000');
      throw new Error('should have failed');
    } catch (e) {
      const err = e as { code: string; status: number; extra: { bytes: number; limit: number } };
      expect(err.code).toBe('too_large');
      expect(err.status).toBe(413);
      expect(err.extra.limit).toBe(MAX_DIAGRAM_BYTES);
      expect(err.extra.bytes).toBeGreaterThan(MAX_DIAGRAM_BYTES);
    }
  });

  it('accepts a diagram under the limit and reports its real size', () => {
    const { content, bytes } = diagramContent(emptyDiagram('Small'), '00000000-0000-4000-8000-000000000000');
    expect(content.id).toBe('00000000-0000-4000-8000-000000000000');
    expect(bytes).toBe(serializedBytes(content));
  });

  it('rejects bodies whose declared or actual size is too big before parsing them', async () => {
    const declared = new Request('http://x/api', { method: 'POST', body: '{}', headers: { 'content-length': String(MAX_DIAGRAM_BYTES * 2) } });
    await expect(readJson(declared, 1000)).rejects.toMatchObject({ code: 'too_large' });
    const actual = new Request('http://x/api', { method: 'POST', body: JSON.stringify({ a: 'é'.repeat(600) }) });
    await expect(readJson(actual, 1000)).rejects.toMatchObject({ code: 'too_large' });
    await expect(readJson(new Request('http://x/api', { method: 'POST', body: 'not json' }), 1000)).rejects.toMatchObject({ code: 'invalid' });
  });

  it('rejects content that is not a diagram', () => {
    expect(() => diagramContent({ version: 2, nodes: [] }, 'id')).toThrow();
    expect(() => diagramContent('x', 'id')).toThrow();
    expect(() => diagramContent([], 'id')).toThrow();
  });
});

describe('database errors to API errors', () => {
  it.each([
    ['DQ001', 'project_limit', 409], ['DQ002', 'diagram_limit', 409], ['DQ003', 'collaborator_limit', 409],
    ['DQ004', 'default_project', 409], ['DQ006', 'invitation_invalid', 400], ['DQ007', 'id_taken', 409],
    ['42501', 'forbidden', 403], ['PGRST301', 'unauthenticated', 401], ['PGRST000', 'db_unavailable', 503],
  ])('%s → %s', (code, api, status) => {
    const e = fromDb({ code, message: '' });
    expect(e.code).toBe(api);
    expect(e.status).toBe(status);
  });
  it('size check violations become too_large', () => {
    expect(fromDb({ code: '23514', message: 'new row violates check constraint "diagram_max_size"' }).code).toBe('too_large');
  });
  it('network failures mean the database is unavailable; unknown errors do not', () => {
    expect(fromDb({ message: 'TypeError: fetch failed' }).code).toBe('db_unavailable');
    expect(fromDb({ code: 'XX000', message: 'boom' }).code).toBe('server_error');
  });
  it('the client sorts failures into what to do next', () => {
    expect(classify(0, 'network')).toBe('network');
    expect(classify(503, 'db_unavailable')).toBe('degraded');
    expect(classify(409, 'conflict')).toBe('conflict');
    expect(classify(409, 'diagram_limit')).toBe('permanent');
    expect(classify(413, 'too_large')).toBe('permanent');
    expect(classify(401, 'unauthenticated')).toBe('permanent');
  });
});

describe('sanitizing cloud diagrams', () => {
  it('keeps every real field of a diagram', () => {
    const d = {
      version: 1, id: 'x', name: 'Shop', direction: 'TB',
      nodes: [{ id: 'api', kind: 'service', label: 'API', groupId: 'vpc', x: 10, y: 20, w: 176, h: 64, color: '#6366f1', comment: 'hi', fields: ['id uuid PK'] }],
      groups: [{ id: 'vpc', kind: 'vpc', label: 'VPC', parentId: 'r', x: 0, y: 0, w: 300, h: 200, sized: true }],
      edges: [{ id: 'e1', from: 'api', to: 'db', label: 'SQL', style: 'async' }],
      flows: [{ id: 'f', name: 'Order', color: '#22c55e', steps: [{ from: 'api', to: 'db', label: 'q', duration: 900, parallel: true, delay: 100, note: 'n' }] }],
    };
    expect(stableJson(sanitizeDiagram(d, 'x'))).toBe(stableJson(d));
  });

  it('removes markup from anything that ends up in SVG attributes', () => {
    const evil = {
      version: 1, name: '<script>alert(1)</script>', nodes: [{ id: 'a"><script>x</script>', kind: 'box" onload="x', label: '<img src=x onerror=alert(1)>', x: '"><svg onload=alert(1)>', y: 0, w: 10, h: 10, color: 'red" onmouseover="alert(1)' }],
      groups: [], edges: [], flows: [{ id: 'f', name: 'F', color: 'url(javascript:alert(1))', steps: [] }],
    };
    const s = sanitizeDiagram(evil, 'id');
    expect(s.nodes[0].x).toBe(0);
    expect(s.nodes[0].color).toBeUndefined();
    expect(s.nodes[0].kind).toBe('box');
    expect(s.nodes[0].id).not.toMatch(/[<>"]/);
    expect(s.flows[0].color).toBe('#22c55e');
    const svg = renderToSvg(s).svg;
    expect(svg).not.toMatch(/<script|onerror=|onload=|onmouseover=|javascript:/i);
  });

  it('accepts only plain colours', () => {
    expect(cleanColor('#abc')).toBe('#abc');
    expect(cleanColor('#AABBCCDD')).toBe('#AABBCCDD');
    expect(cleanColor('teal')).toBe('teal');
    expect(cleanColor('rgb(1,2,3)')).toBeUndefined();
    expect(cleanColor('red;fill:url(x)')).toBeUndefined();
  });

  it('is stable: sanitizing twice changes nothing', () => {
    const once = sanitizeDiagram({ version: 1, name: ' A ', nodes: [{ id: 'a b', label: 1, x: 1 }], groups: [], edges: [{ from: 'a b', to: 'c' }], flows: [] });
    expect(sanitizeDiagram(once, once.id)).toEqual(once);
    // References keep pointing at the same (cleaned) ids.
    expect(once.edges[0].from).toBe(once.nodes[0].id);
  });
});

describe('analytics never sees invitation secrets', () => {
  it('turns analytics off on invitation and auth pages and hides project ids', () => {
    expect(isPrivatePath('/invite/abcdefghijklmnopqrstuvwxyz')).toBe(true);
    expect(isPrivatePath('/auth/callback')).toBe(true);
    expect(isPrivatePath('/app')).toBe(false);
    expect(reportPath('/p/123e4567-e89b-42d3-a456-426614174000')).toBe('/p/[id]');
    expect(reportPath('/invite/secret-token-value-123456')).toBe('/invite/[token]');
  });
});

describe('cloud strings', () => {
  it('have the same keys in English and Spanish, with the same placeholders', () => {
    expect(Object.keys(CLOUD_TEXT.es).sort()).toEqual(Object.keys(CLOUD_TEXT.en).sort());
    for (const [k, v] of Object.entries(CLOUD_TEXT.en)) {
      const vars = (s: string) => (s.match(/\{\w+\}/g) ?? []).sort().join(',');
      expect(vars(CLOUD_TEXT.es[k as keyof typeof CLOUD_TEXT.es]), k).toBe(vars(v));
    }
  });
});

describe('guest mode limit', () => {
  const store = new Map<string, unknown>();
  beforeEach(() => {
    store.clear();
    vi.resetModules();
    vi.doMock('idb-keyval', () => ({
      get: async (k: string) => store.get(k),
      set: async (k: string, v: unknown) => { store.set(k, v); },
      del: async (k: string) => { store.delete(k); },
    }));
  });
  afterEach(() => { vi.doUnmock('idb-keyval'); });

  it('saves up to 5 diagrams, then asks instead of deleting anything', async () => {
    const { guestPersist } = await import('../src/cloud/controller');
    const { useCloud } = await import('../src/cloud/store');
    const { listDocs } = await import('../src/store/persist');
    useCloud.getState().set({ auth: 'guest' });
    for (let i = 0; i < 5; i++) expect(await guestPersist({ ...emptyDiagram(`d${i}`), id: `d${i}` }, 'edit')).toBe('saved');
    // Opening a sixth (e.g. a template) is not creating: nothing is saved, nothing asked.
    expect(await guestPersist({ ...emptyDiagram('t'), id: 't' }, 'load')).toBe('blocked');
    expect(useCloud.getState().dialog).toBeNull();
    // Editing it asks which diagrams to keep.
    expect(await guestPersist({ ...emptyDiagram('t'), id: 't' }, 'edit')).toBe('blocked');
    expect(useCloud.getState().dialog).toEqual({ kind: 'guestLimit' });
    expect((await listDocs()).map((d) => d.id).sort()).toEqual(['d0', 'd1', 'd2', 'd3', 'd4']);
    // Existing diagrams keep saving.
    expect(await guestPersist({ ...emptyDiagram('d0 renamed'), id: 'd0' }, 'edit')).toBe('saved');
    expect(useCloud.getState().guestBlocked).toBe(false);
  });

  it('never deletes diagrams that were already over the limit', async () => {
    const { saveDoc, listDocs } = await import('../src/store/persist');
    for (let i = 0; i < 8; i++) await saveDoc({ ...emptyDiagram(`old${i}`), id: `old${i}` });
    const { guestPersist } = await import('../src/cloud/controller');
    expect(await guestPersist({ ...emptyDiagram('new'), id: 'new' }, 'edit')).toBe('blocked');
    expect(await listDocs()).toHaveLength(8);
  });
});

describe('migration verification', () => {
  it('a copy read back from the server matches what was sent, whatever the key order', async () => {
    const { canonical } = await import('../src/components/cloud/MigrationDialog');
    const local = { ...emptyDiagram('Mine'), id: 'local-1', nodes: [{ id: 'a', kind: 'box' as const, label: 'é ✓', x: 1, y: 2, w: 3, h: 4, color: '#fff' }] };
    const sent = sanitizeDiagram(local, 'cloud-1');
    // The database's json column keeps the exact text, but a proxy could reorder keys.
    const back = JSON.parse(JSON.stringify({ flows: sent.flows, edges: sent.edges, groups: sent.groups, nodes: sent.nodes.map(({ h, w, ...n }) => ({ h, w, ...n })), direction: sent.direction, name: sent.name, id: 'cloud-1', version: 1 }));
    expect(canonical(sanitizeDiagram(back))).toBe(canonical(sent));
  });
  it('any change in content is detected', async () => {
    const { canonical } = await import('../src/components/cloud/MigrationDialog');
    const sent = sanitizeDiagram({ ...emptyDiagram('Mine'), nodes: [{ id: 'a', kind: 'box', label: 'A', x: 1, y: 2, w: 3, h: 4 }] }, 'x');
    const changed = { ...sent, nodes: [{ ...sent.nodes[0], label: 'B' }] };
    expect(canonical(changed)).not.toBe(canonical(sent));
  });
});
