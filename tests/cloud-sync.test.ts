import { describe, expect, it, vi } from 'vitest';
import { SyncEngine, type SyncDeps, type SyncStatus } from '../src/cloud/sync';
import { CloudError } from '../src/cloud/client';
import { HealthMonitor, probe, type Health } from '../src/cloud/health';
import { emptyDiagram, type Diagram } from '../src/model/types';

/** A fake server with versions and mutation ids, like save_diagram/create_diagram in the database. */
function fakeServer() {
  const rows = new Map<string, { version: number; lastMutationId: string | null; content: Diagram }>();
  const calls: string[] = [];
  let failNext: Array<'network-before' | 'network-after' | 'degraded' | 'quota'> = [];
  const api: SyncDeps['api'] = {
    async createDiagram(req) {
      calls.push('create');
      const f = failNext.shift();
      if (f === 'network-before') throw new CloudError('network', 'network');
      if (f === 'degraded') throw new CloudError('degraded', 'db_unavailable', 503);
      if (f === 'quota') throw new CloudError('permanent', 'diagram_limit', 409);
      const existing = rows.get(req.id);
      if (!existing) rows.set(req.id, { version: 1, lastMutationId: null, content: req.content });
      if (f === 'network-after') throw new CloudError('network', 'network');
      return { id: req.id, projectId: req.projectId, version: rows.get(req.id)!.version, created: !existing, updatedAt: '', sizeBytes: 1 };
    },
    async saveDiagram(req) {
      calls.push(`save:${req.baseVersion}`);
      const f = failNext.shift();
      if (f === 'network-before') throw new CloudError('network', 'network');
      if (f === 'degraded') throw new CloudError('degraded', 'db_unavailable', 503);
      const row = rows.get(req.id)!;
      if (row.version === req.baseVersion) {
        row.version++;
        row.lastMutationId = req.mutationId;
        row.content = req.content;
        if (f === 'network-after') throw new CloudError('network', 'network');
        return { status: 'saved', version: row.version, updatedAt: '', sizeBytes: 1 };
      }
      if (row.lastMutationId === req.mutationId) return { status: 'duplicate', version: row.version, updatedAt: '', sizeBytes: 1 };
      throw new CloudError('conflict', 'conflict', 409, { version: row.version });
    },
    async getDiagram(id) {
      calls.push('get');
      const row = rows.get(id)!;
      return { diagram: { id, projectId: 'p', name: row.content.name, version: row.version, sizeBytes: 1, updatedAt: '', content: row.content, role: 'owner', lastMutationId: row.lastMutationId } };
    },
  };
  return { api, rows, calls, fail: (...f: typeof failNext) => { failNext = f; } };
}

function setup() {
  vi.useFakeTimers();
  const server = fakeServer();
  const statuses: SyncStatus[] = [];
  let n = 0;
  const failures: string[] = [];
  const engine = new SyncEngine({
    api: server.api,
    setTimeout: (fn, ms) => setTimeout(fn, ms),
    clearTimeout: (id) => clearTimeout(id as ReturnType<typeof setTimeout>),
    now: () => Date.now(),
    uuid: () => `m${++n}`,
    onFailure: (k) => failures.push(k),
  }, (s) => statuses.push(s));
  const last = () => statuses[statuses.length - 1];
  const doc = (name: string): Diagram => ({ ...emptyDiagram(name), id: 'd1' });
  return { engine, server, statuses, last, failures, doc };
}

const settle = async (ms = 0) => { await vi.advanceTimersByTimeAsync(ms); };

describe('cloud sync engine', () => {
  it('creates a new diagram on the first edit, then saves versions', async () => {
    const { engine, server, last, doc } = setup();
    engine.attach({ id: 'd1', projectId: 'p', version: 0, role: 'owner' }, doc('a'));
    expect(last()).toMatchObject({ state: 'idle', unsynced: true });
    await settle(5000);
    expect(server.calls).toEqual([]); // untouched new diagrams are not created on their own
    engine.edit(doc('b'));
    await settle(1000);
    expect(server.calls).toEqual(['create']);
    expect(last()).toMatchObject({ state: 'saved', unsynced: false });
    engine.edit(doc('c'));
    await settle(1000);
    expect(server.calls).toEqual(['create', 'save:1']);
    expect(server.rows.get('d1')!.content.name).toBe('c');
    vi.useRealTimers();
  });

  it('debounces bursts of edits into one save', async () => {
    const { engine, server, doc } = setup();
    engine.attach({ id: 'd1', projectId: 'p', version: 0, role: 'owner' });
    engine.edit(doc('a'));
    await settle(1000);
    for (let i = 0; i < 10; i++) { engine.edit(doc(`x${i}`)); await settle(100); }
    await settle(1000);
    expect(server.calls).toEqual(['create', 'save:1']);
    expect(server.rows.get('d1')!.content.name).toBe('x9');
    vi.useRealTimers();
  });

  it('keeps changes in memory while offline and retries with growing delays', async () => {
    const { engine, server, last, failures, doc } = setup();
    engine.attach({ id: 'd1', projectId: 'p', version: 0, role: 'owner' });
    engine.edit(doc('a'));
    await settle(1000);
    server.fail('network-before', 'network-before', 'network-before');
    engine.edit(doc('offline edit'));
    await settle(1000);
    expect(last()).toMatchObject({ state: 'retrying', unsynced: true });
    expect(failures).toEqual(['network']);
    const t1 = last().nextRetryAt! - Date.now();
    await settle(t1);
    const t2 = last().nextRetryAt! - Date.now();
    expect(t2).toBeGreaterThan(t1);
    await settle(t2);
    await settle(last().nextRetryAt! - Date.now());
    expect(last()).toMatchObject({ state: 'saved', unsynced: false });
    expect(server.rows.get('d1')!.content.name).toBe('offline edit');
    vi.useRealTimers();
  });

  it('caps the retry delay', async () => {
    const { engine, server, last, doc } = setup();
    engine.attach({ id: 'd1', projectId: 'p', version: 0, role: 'owner' });
    server.fail(...Array(12).fill('degraded'));
    engine.edit(doc('a'));
    await settle(1000);
    for (let i = 0; i < 10; i++) await settle(last().nextRetryAt! - Date.now());
    expect(last().nextRetryAt! - Date.now()).toBeLessThanOrEqual(36_000);
    vi.useRealTimers();
  });

  it('sends right away when the backend comes back', async () => {
    const { engine, server, last, doc } = setup();
    engine.attach({ id: 'd1', projectId: 'p', version: 0, role: 'owner' });
    server.fail('network-before');
    engine.edit(doc('a'));
    await settle(1000);
    expect(last().state).toBe('retrying');
    engine.resume();
    await settle(0);
    expect(last()).toMatchObject({ state: 'saved', unsynced: false });
    vi.useRealTimers();
  });

  it('a lost response does not create a duplicate or a false conflict', async () => {
    const { engine, server, last, doc } = setup();
    engine.attach({ id: 'd1', projectId: 'p', version: 1, role: 'owner' });
    server.rows.set('d1', { version: 1, lastMutationId: null, content: doc('v1') });
    server.fail('network-after'); // saved on the server, but the answer never arrived
    engine.edit(doc('v2'));
    await settle(1000);
    expect(server.rows.get('d1')!.version).toBe(2);
    expect(last().state).toBe('retrying');
    // Same snapshot again: the server recognises the mutation id.
    engine.resume();
    await settle(0);
    expect(last()).toMatchObject({ state: 'saved', unsynced: false });
    expect(server.rows.get('d1')!.version).toBe(2);
  });

  it('after a lost response, a newer edit checks what landed before saving', async () => {
    const { engine, server, last, doc } = setup();
    engine.attach({ id: 'd1', projectId: 'p', version: 1, role: 'owner' });
    server.rows.set('d1', { version: 1, lastMutationId: null, content: doc('v1') });
    server.fail('network-after');
    engine.edit(doc('v2'));
    await settle(1000);
    engine.edit(doc('v3'));
    engine.resume();
    await settle(2000);
    expect(server.calls.slice(-2)).toEqual(['get', 'save:2']);
    expect(last()).toMatchObject({ state: 'saved', unsynced: false });
    expect(server.rows.get('d1')).toMatchObject({ version: 3 });
    expect(server.rows.get('d1')!.content.name).toBe('v3');
    vi.useRealTimers();
  });

  it('a retried create returns the same diagram and saves the latest content on it', async () => {
    const { engine, server, last, doc } = setup();
    engine.attach({ id: 'd1', projectId: 'p', version: 0, role: 'owner' });
    server.fail('network-after');
    engine.edit(doc('first'));
    await settle(1000);
    engine.edit(doc('second'));
    engine.resume();
    await settle(2000);
    expect(server.calls).toEqual(['create', 'create', 'save:1']);
    expect(server.rows.size).toBe(1);
    expect(server.rows.get('d1')!.content.name).toBe('second');
    expect(last().state).toBe('saved');
    vi.useRealTimers();
  });

  it('reports a conflict, keeps local changes, and never overwrites without being told', async () => {
    const { engine, server, last, doc } = setup();
    server.rows.set('d1', { version: 1, lastMutationId: null, content: doc('v1') });
    engine.attach({ id: 'd1', projectId: 'p', version: 1, role: 'owner' });
    server.rows.set('d1', { version: 2, lastMutationId: 'other-device', content: doc('from phone') });
    engine.edit(doc('mine'));
    await settle(1000);
    expect(last()).toMatchObject({ state: 'conflict', unsynced: true, serverVersion: 2 });
    expect(server.rows.get('d1')!.content.name).toBe('from phone');
    engine.resume(); // the backend being healthy does not resolve a conflict
    engine.edit(doc('mine, more'));
    await settle(5000);
    expect(server.rows.get('d1')!.content.name).toBe('from phone');
    expect(engine.unsavedContent()!.name).toBe('mine, more');
    await engine.resolveConflict('overwrite');
    await settle(0);
    expect(server.rows.get('d1')).toMatchObject({ version: 3 });
    expect(server.rows.get('d1')!.content.name).toBe('mine, more');
    vi.useRealTimers();
  });

  it('discarding a conflict forgets local changes only when asked', async () => {
    const { engine, server, last, doc } = setup();
    server.rows.set('d1', { version: 2, lastMutationId: 'x', content: doc('theirs') });
    engine.attach({ id: 'd1', projectId: 'p', version: 1, role: 'owner' });
    engine.edit(doc('mine'));
    await settle(1000);
    expect(engine.hasUnsynced()).toBe(true);
    await engine.resolveConflict('discard');
    expect(engine.hasUnsynced()).toBe(false);
    expect(last()).toMatchObject({ state: 'idle', unsynced: false });
    vi.useRealTimers();
  });

  it('stops on errors that need the user and keeps the content', async () => {
    const { engine, server, last, doc } = setup();
    server.fail('quota');
    engine.attach({ id: 'd1', projectId: 'p', version: 0, role: 'owner' });
    engine.edit(doc('a'));
    await settle(60_000);
    expect(last()).toMatchObject({ state: 'error', error: 'diagram_limit', unsynced: true });
    expect(server.calls).toEqual(['create']);
    engine.retry();
    await settle(0);
    expect(last()).toMatchObject({ state: 'saved' });
    vi.useRealTimers();
  });

  it('viewers keep changes in the tab and never send them', async () => {
    const { engine, server, last, doc } = setup();
    engine.attach({ id: 'd1', projectId: 'p', version: 3, role: 'viewer' });
    engine.edit(doc('scribble'));
    await engine.flush();
    await settle(5000);
    expect(server.calls).toEqual([]);
    expect(last()).toMatchObject({ state: 'readonly', unsynced: true });
    vi.useRealTimers();
  });

  it('follows another tab\'s save only when there is nothing unsaved here', async () => {
    const { engine, doc } = setup();
    engine.attach({ id: 'd1', projectId: 'p', version: 2, role: 'owner' });
    expect(engine.remoteVersion('d1', 3)).toBe('reload');
    expect(engine.remoteVersion('d1', 2)).toBe('ignore');
    expect(engine.remoteVersion('other', 9)).toBe('ignore');
    engine.edit(doc('x'));
    expect(engine.remoteVersion('d1', 3)).toBe('ignore');
    vi.useRealTimers();
  });

  it('serialises saves through the cross-tab lock', async () => {
    vi.useFakeTimers();
    const server = fakeServer();
    const held: string[] = [];
    const engine = new SyncEngine({
      api: server.api, setTimeout: (f, ms) => setTimeout(f, ms), clearTimeout: (id) => clearTimeout(id as ReturnType<typeof setTimeout>),
      now: () => Date.now(), uuid: () => crypto.randomUUID(),
      lock: async (name, fn) => { held.push(name); return fn(); },
    }, () => {});
    engine.attach({ id: 'd1', projectId: 'p', version: 0, role: 'owner' });
    engine.edit({ ...emptyDiagram('a'), id: 'd1' });
    await vi.advanceTimersByTimeAsync(1000);
    expect(held).toEqual(['dac-save:d1']);
    vi.useRealTimers();
  });

  it('never writes to browser storage', async () => {
    const setItem = vi.spyOn(Storage.prototype, 'setItem');
    const idb = vi.fn();
    const g = globalThis as unknown as { indexedDB?: unknown };
    const prev = g.indexedDB;
    g.indexedDB = { open: idb };
    const { engine, server, doc } = setup();
    engine.attach({ id: 'd1', projectId: 'p', version: 0, role: 'owner' });
    server.fail('network-before', 'network-before');
    engine.edit(doc('a'));
    await settle(10_000);
    engine.resume();
    await settle(1000);
    expect(setItem).not.toHaveBeenCalled();
    expect(idb).not.toHaveBeenCalled();
    g.indexedDB = prev;
    setItem.mockRestore();
    vi.useRealTimers();
  });
});

describe('backend health', () => {
  const res = (status: number, body: unknown) => new Response(JSON.stringify(body), { status });

  it('tells offline, degraded, online and disabled apart', async () => {
    const online = () => true;
    expect(await probe({ isOnline: () => false, fetch: vi.fn() }, 1000)).toBe('offline');
    expect(await probe({ isOnline: online, fetch: vi.fn().mockRejectedValue(new TypeError('fetch failed')) }, 1000)).toBe('offline');
    expect(await probe({ isOnline: online, fetch: vi.fn().mockResolvedValue(res(503, { status: 'degraded' })) }, 1000)).toBe('degraded');
    expect(await probe({ isOnline: online, fetch: vi.fn().mockResolvedValue(res(500, 'oops')) }, 1000)).toBe('degraded');
    expect(await probe({ isOnline: online, fetch: vi.fn().mockResolvedValue(res(200, { status: 'ok' })) }, 1000)).toBe('online');
    expect(await probe({ isOnline: online, fetch: vi.fn().mockResolvedValue(res(200, { status: 'disabled' })) }, 1000)).toBe('disabled');
  });

  it('does not trust navigator.onLine alone: online browser, unreachable backend', async () => {
    expect(await probe({ isOnline: () => true, fetch: vi.fn().mockRejectedValue(new TypeError('Failed to fetch')) }, 1000)).toBe('offline');
  });

  it('polls slowly when healthy, backs off when not, detects recovery, and cleans up', async () => {
    vi.useFakeTimers();
    let up = false;
    const fetch = vi.fn(async () => (up ? res(200, { status: 'ok' }) : res(503, { status: 'degraded' })));
    const seen: Health[] = [];
    const m = new HealthMonitor({
      fetch: fetch as unknown as typeof globalThis.fetch,
      setTimeout: (f, ms) => setTimeout(f, ms), clearTimeout: (id) => clearTimeout(id as ReturnType<typeof setTimeout>),
      isOnline: () => true, isVisible: () => true,
    }, (h) => seen.push(h), { healthyMs: 60_000, minRetryMs: 2_000, maxRetryMs: 30_000, timeoutMs: 1_000 });
    m.start();
    await vi.advanceTimersByTimeAsync(0);
    expect(seen).toEqual(['degraded']);
    expect(m.nextDelay()).toBe(2_000);
    await vi.advanceTimersByTimeAsync(2_000);
    expect(m.nextDelay()).toBe(4_000);
    for (let i = 0; i < 8; i++) await vi.advanceTimersByTimeAsync(30_000);
    expect(m.nextDelay()).toBe(30_000);
    up = true;
    await m.check(); // e.g. the 'online' event or a tab coming back into view
    expect(seen[seen.length - 1]).toBe('online');
    expect(m.nextDelay()).toBe(60_000);
    const before = fetch.mock.calls.length;
    await vi.advanceTimersByTimeAsync(59_000);
    expect(fetch.mock.calls.length).toBe(before);
    m.stop();
    await vi.advanceTimersByTimeAsync(600_000);
    expect(fetch.mock.calls.length).toBe(before);
    expect(vi.getTimerCount()).toBe(0);
    vi.useRealTimers();
  });

  it('does not poll while the tab is hidden and the backend is healthy', async () => {
    vi.useFakeTimers();
    const fetch = vi.fn(async () => res(200, { status: 'ok' }));
    const m = new HealthMonitor({
      fetch: fetch as unknown as typeof globalThis.fetch,
      setTimeout: (f, ms) => setTimeout(f, ms), clearTimeout: (id) => clearTimeout(id as ReturnType<typeof setTimeout>),
      isOnline: () => true, isVisible: () => false,
    }, () => {});
    m.start();
    await vi.advanceTimersByTimeAsync(600_000);
    expect(fetch).toHaveBeenCalledTimes(1);
    m.stop();
    vi.useRealTimers();
  });
});
