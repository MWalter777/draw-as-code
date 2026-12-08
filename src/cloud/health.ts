/**
 * Backend health, for the status indicator and to know when to retry unsaved changes.
 * navigator.onLine only says whether the browser has a network; the real test is asking
 * /api/health, which also checks the database.
 */
export type Health = 'unknown' | 'online' | 'offline' | 'degraded' | 'disabled';

export interface HealthDeps {
  fetch: typeof fetch;
  setTimeout: (fn: () => void, ms: number) => unknown;
  clearTimeout: (id: unknown) => void;
  isOnline: () => boolean;
  isVisible: () => boolean;
}

export interface HealthOptions {
  /** How often to check while everything is fine (and the tab is visible). */
  healthyMs: number;
  /** First retry after a failure; doubles up to maxRetryMs. */
  minRetryMs: number;
  maxRetryMs: number;
  timeoutMs: number;
}

export const DEFAULT_HEALTH: HealthOptions = { healthyMs: 60_000, minRetryMs: 2_000, maxRetryMs: 30_000, timeoutMs: 5_000 };

export async function probe(deps: Pick<HealthDeps, 'fetch' | 'isOnline'>, timeoutMs: number): Promise<Health> {
  if (!deps.isOnline()) return 'offline';
  try {
    const res = await deps.fetch('/api/health', { cache: 'no-store', signal: AbortSignal.timeout(timeoutMs) });
    let status = '';
    try { status = String(((await res.json()) as { status?: string }).status ?? ''); } catch { /* not JSON */ }
    if (res.ok && status === 'ok') return 'online';
    if (res.ok && status === 'disabled') return 'disabled';
    return 'degraded';
  } catch {
    return 'offline';
  }
}

export class HealthMonitor {
  private state: Health = 'unknown';
  private timer: unknown = null;
  private failures = 0;
  private running = false;
  private checking: Promise<Health> | null = null;

  constructor(private deps: HealthDeps, private onChange: (h: Health) => void, private opts: HealthOptions = DEFAULT_HEALTH) {}

  get current(): Health { return this.state; }

  start() {
    if (this.running) return;
    this.running = true;
    void this.check();
  }

  stop() {
    this.running = false;
    this.clear();
  }

  /** Check right away (on 'online', tab shown, or after a failed request). Concurrent calls share one request. */
  check(): Promise<Health> {
    if (this.checking) return this.checking;
    this.clear();
    this.checking = probe(this.deps, this.opts.timeoutMs).then((h) => {
      this.checking = null;
      this.set(h);
      this.schedule();
      return h;
    });
    return this.checking;
  }

  /** A request elsewhere failed: show it now and check sooner than usual. */
  reportFailure(kind: 'network' | 'degraded') {
    this.set(kind === 'network' ? 'offline' : 'degraded');
    this.schedule();
  }

  /** A request elsewhere succeeded: the backend is fine. */
  reportSuccess() {
    if (this.state !== 'online' && this.state !== 'disabled') {
      this.set('online');
      this.schedule();
    }
  }

  /** The browser lost its network: no need to ask the server. */
  wentOffline() {
    this.set('offline');
    this.schedule();
  }

  visibilityChanged() {
    if (this.deps.isVisible() && this.running) void this.check();
  }

  /** Next check: rarely while healthy (and never while the tab is hidden), with backoff while not. */
  nextDelay(): number | null {
    if (this.state === 'disabled') return null;
    if (this.state === 'online') return this.deps.isVisible() ? this.opts.healthyMs : null;
    return Math.min(this.opts.minRetryMs * 2 ** Math.max(0, this.failures - 1), this.opts.maxRetryMs);
  }

  private set(h: Health) {
    this.failures = h === 'online' || h === 'disabled' ? 0 : this.failures + 1;
    if (h !== this.state) {
      this.state = h;
      this.onChange(h);
    }
  }

  private schedule() {
    this.clear();
    if (!this.running) return;
    const ms = this.nextDelay();
    if (ms !== null) this.timer = this.deps.setTimeout(() => { this.timer = null; void this.check(); }, ms);
  }

  private clear() {
    if (this.timer !== null) this.deps.clearTimeout(this.timer);
    this.timer = null;
  }
}
