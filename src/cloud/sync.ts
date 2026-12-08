/**
 * Saves the open cloud diagram. Unsaved changes live only in memory (this object): nothing
 * is written to localStorage, IndexedDB or any other browser storage, so closing the tab
 * while offline loses them, and the UI says so.
 *
 * - Edits are debounced, then sent with the version they are based on (optimistic concurrency).
 * - Each snapshot gets a mutation id; resending it after a lost response is recognised by the
 *   server as a duplicate, so retries never create extra versions or false conflicts.
 * - Network and server failures retry with exponential backoff (capped), and immediately
 *   when the health monitor sees the backend come back.
 * - A newer version saved elsewhere is reported as a conflict; local changes are kept until
 *   the user decides.
 * - Saves of the same diagram from several tabs are serialised with a Web Lock.
 */
import { CloudError, type CloudApi } from './client';
import type { Diagram } from '../model/types';

export type SaveState =
  | 'idle'      // nothing to save (just opened or everything saved)
  | 'pending'   // changes waiting for the debounce
  | 'saving'
  | 'saved'
  | 'retrying'  // a save failed for a transient reason; will retry
  | 'conflict'
  | 'error'     // needs the user: quota, size, permission, session, terms
  | 'readonly'; // viewer: changes stay in this tab only

export interface SyncStatus {
  state: SaveState;
  /** Changes in memory that the server does not have yet. */
  unsynced: boolean;
  error?: string;
  /** For conflicts: the newer version on the server. */
  serverVersion?: number;
  lastSavedAt?: number;
  nextRetryAt?: number;
}

export interface SyncDoc {
  id: string;
  projectId: string;
  /** Server version the editor content is based on; 0 when the diagram does not exist on the server yet. */
  version: number;
  role: 'owner' | 'editor' | 'viewer' | 'reader';
}

export interface SyncDeps {
  api: Pick<CloudApi, 'createDiagram' | 'saveDiagram' | 'getDiagram'>;
  setTimeout: (fn: () => void, ms: number) => unknown;
  clearTimeout: (id: unknown) => void;
  now: () => number;
  uuid: () => string;
  /** Runs fn while holding a lock shared by every tab (navigator.locks); optional. */
  lock?: <T>(name: string, fn: () => Promise<T>) => Promise<T>;
  /** Tells other tabs a diagram has a new version; optional. */
  announce?: (id: string, version: number) => void;
  onFailure?: (kind: 'network' | 'degraded') => void;
  onSuccess?: () => void;
}

export interface SyncOptions { debounceMs: number; maxWaitMs: number; minRetryMs: number; maxRetryMs: number }
export const DEFAULT_SYNC: SyncOptions = { debounceMs: 800, maxWaitMs: 5_000, minRetryMs: 1_000, maxRetryMs: 30_000 };

interface Pending { content: Diagram; mutationId: string }

export class SyncEngine {
  private doc: SyncDoc | null = null;
  /** The newest local snapshot not yet confirmed by the server. */
  private pending: Pending | null = null;
  /** A save whose outcome is unknown (the response was lost): check before sending another. */
  private uncertain: string | null = null;
  private sending = false;
  private timer: unknown = null;
  private firstPendingAt = 0;
  private attempt = 0;
  private status: SyncStatus = { state: 'idle', unsynced: false };
  /** While paused (offline, conflict, error) only retry()/resume() sends. */
  private blocked = false;

  constructor(private deps: SyncDeps, private onStatus: (s: SyncStatus) => void, private opts: SyncOptions = DEFAULT_SYNC) {}

  get current(): SyncDoc | null { return this.doc; }
  get state(): SyncStatus { return this.status; }
  hasUnsynced(): boolean { return this.pending !== null; }
  /** The unsaved snapshot, e.g. to export it or save it as a copy. */
  unsavedContent(): Diagram | null { return this.pending?.content ?? null; }

  /** Starts tracking a diagram. Throws away nothing: call only when there are no unsynced changes, or after the user chose to discard them. */
  attach(doc: SyncDoc, initial?: Diagram) {
    this.clearTimer();
    this.doc = { ...doc };
    this.pending = null;
    this.uncertain = null;
    this.attempt = 0;
    this.blocked = false;
    this.emit({ state: doc.role === 'viewer' || doc.role === 'reader' ? 'readonly' : 'idle', unsynced: false });
    // A diagram that does not exist on the server yet is created with the first change or an explicit save.
    if (initial && doc.version === 0) this.edit(initial, false);
  }

  detach() {
    this.clearTimer();
    this.doc = null;
    this.pending = null;
    this.uncertain = null;
    this.emit({ state: 'idle', unsynced: false });
  }

  /** Records the editor's latest content. `schedule` false keeps it pending without sending (new, untouched diagrams). */
  edit(content: Diagram, schedule = true) {
    if (!this.doc) return;
    if (this.doc.role === 'viewer' || this.doc.role === 'reader') {
      this.pending = { content, mutationId: this.deps.uuid() };
      this.emit({ state: 'readonly', unsynced: true });
      return;
    }
    if (!this.pending) this.firstPendingAt = this.deps.now();
    this.pending = { content, mutationId: this.deps.uuid() };
    if (!schedule) { this.emit({ ...this.status, unsynced: true }); return; }
    if (this.blocked) { this.emit({ ...this.status, unsynced: true }); return; }
    this.emit({ state: this.sending ? 'saving' : 'pending', unsynced: true });
    this.schedule(Math.min(this.opts.debounceMs, Math.max(0, this.firstPendingAt + this.opts.maxWaitMs - this.deps.now())));
  }

  /** Save now (Ctrl+S, "Save" button, page hide). */
  flush(): Promise<void> {
    this.clearTimer();
    return this.send();
  }

  /** The backend is reachable again: send what is waiting, starting the backoff over. */
  resume() {
    if (this.status.state === 'conflict' || this.status.state === 'error' || this.status.state === 'readonly') return;
    this.blocked = false;
    this.attempt = 0;
    if (this.pending) { this.clearTimer(); void this.send(); }
  }

  /** After the user fixed what blocked saving (signed in again, freed a slot, accepted terms). */
  retry() {
    if (this.status.state === 'readonly') return;
    this.blocked = false;
    this.attempt = 0;
    this.emit({ state: this.pending ? 'pending' : 'idle', unsynced: !!this.pending });
    void this.flush();
  }

  /**
   * Conflict resolution.
   * 'overwrite': save the local content on top of the newer server version (the user chose it).
   * 'discard':   forget local changes; the caller loads the server version and calls attach().
   */
  async resolveConflict(choice: 'overwrite' | 'discard') {
    if (!this.doc) return;
    if (choice === 'discard') {
      this.pending = null;
      this.uncertain = null;
      this.blocked = false;
      this.emit({ state: 'idle', unsynced: false });
      return;
    }
    const v = this.status.serverVersion;
    if (v) this.doc.version = v;
    this.uncertain = null;
    if (this.pending) this.pending = { ...this.pending, mutationId: this.deps.uuid() };
    this.retry();
  }

  /** A diagram not created yet can still go to another project (e.g. the chosen one was full). */
  moveNew(projectId: string): boolean {
    // Not while the create request is on its way: it would land in the old project.
    if (!this.doc || this.doc.version !== 0 || this.sending) return false;
    this.doc.projectId = projectId;
    return true;
  }

  /** Another tab saved this diagram. Without local changes nothing to do but follow; with them, the next save will report the conflict. */
  remoteVersion(id: string, version: number): 'reload' | 'ignore' {
    if (!this.doc || this.doc.id !== id || version <= this.doc.version) return 'ignore';
    return this.pending || this.sending ? 'ignore' : 'reload';
  }

  private schedule(ms: number) {
    this.clearTimer();
    this.timer = this.deps.setTimeout(() => { this.timer = null; void this.send(); }, ms);
  }

  private clearTimer() {
    if (this.timer !== null) this.deps.clearTimeout(this.timer);
    this.timer = null;
  }

  private emit(s: SyncStatus) {
    this.status = { lastSavedAt: this.status.lastSavedAt, ...s };
    this.onStatus(this.status);
  }

  private async send(): Promise<void> {
    const doc = this.doc;
    if (!doc || !this.pending || this.sending) return;
    if (doc.role === 'viewer' || doc.role === 'reader') return;
    this.sending = true;
    const snap = this.pending;
    this.emit({ state: 'saving', unsynced: true });
    const run = () => this.sendOnce(doc, snap);
    try {
      await (this.deps.lock ? this.deps.lock(`dac-save:${doc.id}`, run) : run());
      if (this.doc !== doc) return;
      this.attempt = 0;
      this.deps.onSuccess?.();
      // Changes made while this save was in flight are sent next.
      if (this.pending === snap) {
        this.pending = null;
        this.emit({ state: 'saved', unsynced: false, lastSavedAt: this.deps.now() });
      } else {
        this.emit({ state: 'pending', unsynced: true, lastSavedAt: this.deps.now() });
        this.schedule(this.opts.debounceMs);
      }
    } catch (e) {
      if (this.doc !== doc) return;
      this.failed(e);
    } finally {
      this.sending = false;
    }
  }

  private async sendOnce(doc: SyncDoc, snap: Pending) {
    if (doc.version === 0) {
      // Create; retrying with the same id returns the row the first attempt made.
      const r = await this.deps.api.createDiagram({ id: doc.id, projectId: doc.projectId, name: snap.content.name, content: snap.content });
      doc.version = r.version;
      if (!r.created) {
        // An earlier attempt created it with older content: save the latest on top.
        const s = await this.deps.api.saveDiagram({ id: doc.id, baseVersion: doc.version, mutationId: snap.mutationId, name: snap.content.name, content: snap.content });
        doc.version = s.version;
      }
      this.deps.announce?.(doc.id, doc.version);
      return;
    }
    if (this.uncertain && this.uncertain !== snap.mutationId) {
      // The last save's response was lost. Did it land? Ask before sending something new on top.
      const { diagram } = await this.deps.api.getDiagram(doc.id);
      if (diagram.lastMutationId === this.uncertain) doc.version = diagram.version;
      else if (diagram.version !== doc.version) throw new CloudError('conflict', 'conflict', 409, { version: diagram.version });
      this.uncertain = null;
    }
    this.uncertain = snap.mutationId;
    const r = await this.deps.api.saveDiagram({ id: doc.id, baseVersion: doc.version, mutationId: snap.mutationId, name: snap.content.name, content: snap.content });
    this.uncertain = null;
    doc.version = r.version;
    this.deps.announce?.(doc.id, doc.version);
  }

  private failed(e: unknown) {
    const err = e instanceof CloudError ? e : new CloudError('network', 'network');
    // Only a lost response leaves the outcome unknown; a clear refusal means nothing was written.
    if (err.kind !== 'network') this.uncertain = null;
    if (err.kind === 'conflict') {
      this.blocked = true;
      this.emit({ state: 'conflict', unsynced: true, serverVersion: Number(err.body.version) || undefined });
      return;
    }
    if (err.kind === 'permanent') {
      this.blocked = true;
      this.emit({ state: 'error', unsynced: true, error: err.code });
      return;
    }
    this.deps.onFailure?.(err.kind === 'network' ? 'network' : 'degraded');
    this.attempt++;
    const base = Math.min(this.opts.minRetryMs * 2 ** (this.attempt - 1), this.opts.maxRetryMs);
    const ms = Math.round(base * (0.8 + Math.random() * 0.4));
    this.emit({ state: 'retrying', unsynced: true, error: err.code, nextRetryAt: this.deps.now() + ms });
    this.schedule(ms);
  }
}
