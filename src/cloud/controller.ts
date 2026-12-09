'use client';
/**
 * Where the studio's diagrams are kept:
 *  - guests: this browser (IndexedDB), up to GUEST_DIAGRAM_LIMIT diagrams, as before;
 *  - signed-in users: the cloud, through /api/cloud. Their unsaved changes live only in memory
 *    (SyncEngine): never in browser storage, so the guest storage is not an offline cache.
 */
import { isPrivateSource } from './shareLink';
import { createBrowserClient } from '@supabase/ssr';
import type { SupabaseClient } from '@supabase/supabase-js';
import { cloudEnabled, SUPABASE_KEY, SUPABASE_URL, TERMS_VERSION, type AuthProvider } from './config';
import { cloudApi, CloudError } from './client';
import { HealthMonitor } from './health';
import { SyncEngine, type SyncStatus } from './sync';
import { hasRoom, projectById, useCloud, writableProjects, type BackgroundDoc } from './store';
import { GUEST_DIAGRAM_LIMIT } from './limits';
import { listDocs, saveDoc } from '../store/persist';
import { useStore, type Origin } from '../store/diagram';
import { cloudText } from '../i18n/cloud';
import { useLocale } from '../store/locale';
import { isBlankDiagram, type Diagram } from '../model/types';

let client: SupabaseClient | null = null;
export function browserClient(): SupabaseClient {
  if (!client) client = createBrowserClient(SUPABASE_URL, SUPABASE_KEY);
  return client;
}

const engines = new Map<string, SyncEngine>();
let activeId: string | null = null;
let monitor: HealthMonitor | null = null;
let channel: BroadcastChannel | null = null;
const tabId = typeof crypto !== 'undefined' && 'randomUUID' in crypto ? crypto.randomUUID() : String(Math.random());

const set = (patch: Parameters<ReturnType<typeof useCloud.getState>['set']>[0]) => useCloud.getState().set(patch);
const signedIn = () => useCloud.getState().auth === 'signed_in';

/* ------------------------------------------------------------------ auth */

/** Decides guest or cloud mode before the studio opens a document. */
export async function bootCloud(): Promise<'disabled' | 'guest' | 'signed_in'> {
  if (!cloudEnabled()) {
    set({ auth: 'disabled', health: 'disabled' });
    void refreshGuestCount();
    return 'disabled';
  }
  let session = null;
  try { session = (await browserClient().auth.getSession()).data.session; } catch { /* treat as guest */ }
  browserClient().auth.onAuthStateChange((event) => {
    // Signed out in another tab: unsaved changes stay in memory and report "sign in again".
    if (event === 'SIGNED_OUT' && signedIn() && !anyUnsynced()) location.assign('/app');
  });
  if (!session) {
    set({ auth: 'guest', health: 'disabled' });
    void refreshGuestCount();
    return 'guest';
  }
  set({ auth: 'signed_in' });
  await refreshWorkspace();
  return useCloud.getState().auth === 'signed_in' ? 'signed_in' : 'guest';
}

export async function refreshWorkspace(): Promise<void> {
  try {
    const ws = await cloudApi.workspace();
    const s = useCloud.getState();
    const known = (id: string | null) => (id && ws.projects.some((p) => p.id === id) ? id : null);
    // Keep the project the user is looking at; after a reload, the one they last chose.
    const current = known(s.projectId) ?? known(rememberedProject());
    const pick = current ?? ws.projects.find((p) => p.role !== 'viewer' && p.diagrams.length < p.diagramLimit)?.id ?? ws.projects.find((p) => p.isDefault)?.id ?? null;
    set({ workspace: ws, workspaceError: null, projectId: pick });
    monitor?.reportSuccess();
    // A diagram started before the projects were known (e.g. offline at start) gets one now.
    const e = activeId ? engines.get(activeId) : undefined;
    if (e?.current && !e.current.projectId && pick) { e.moveNew(pick); if (e.hasUnsynced()) e.resume(); }
    if (ws.termsAccepted !== TERMS_VERSION && !useCloud.getState().dialog) set({ dialog: { kind: 'terms' } });
  } catch (e) {
    const err = e as CloudError;
    if (err.code === 'unauthenticated') {
      // The session is gone (expired or revoked). Without unsaved work, fall back to guest mode.
      if (!anyUnsynced()) { await browserClient().auth.signOut({ scope: 'local' }).catch(() => {}); set({ auth: 'guest', workspace: null, health: 'disabled' }); void refreshGuestCount(); }
      set({ workspaceError: 'unauthenticated' });
      return;
    }
    set({ workspaceError: err.code ?? 'network' });
    if (err.kind === 'network' || err.kind === 'degraded') monitor?.reportFailure(err.kind);
  }
}

export async function signIn(provider: AuthProvider, next = '/?signed_in=1') {
  const { error } = await browserClient().auth.signInWithOAuth({
    provider,
    options: { redirectTo: `${location.origin}/auth/callback?next=${encodeURIComponent(next)}` },
  });
  if (error) throw error;
}

/** Adds another sign-in method to the current account (needs "manual linking" enabled in Supabase). */
export async function linkProvider(provider: AuthProvider) {
  const { error } = await browserClient().auth.linkIdentity({
    provider,
    options: { redirectTo: `${location.origin}/auth/callback?next=${encodeURIComponent('/?linked=1')}` },
  });
  if (error) throw error;
}

export async function signOut() {
  for (const e of engines.values()) e.detach();
  engines.clear();
  activeId = null;
  await browserClient().auth.signOut().catch(() => {});
  // A full reload drops every cloud diagram from memory and opens the guest studio.
  location.assign('/app');
}

export async function deleteAccount() {
  await cloudApi.deleteAccount();
  for (const e of engines.values()) e.detach();
  engines.clear();
  await browserClient().auth.signOut({ scope: 'local' }).catch(() => {});
  location.assign('/app?account_deleted=1');
}

export async function acceptTerms() {
  await cloudApi.acceptTerms(TERMS_VERSION);
  const ws = useCloud.getState().workspace;
  if (ws) set({ workspace: { ...ws, termsAccepted: TERMS_VERSION } });
  for (const e of engines.values()) if (e.state.error === 'terms_required') e.retry();
}

/* ------------------------------------------------------------------ health and tabs */

/** Starts health polling and cross-tab messages for signed-in users. Returns a cleanup function. */
/** Viewers and readers of someone else's public diagram cannot change it at all. */
function syncReadOnly() {
  const role = useCloud.getState().active?.role;
  const on = role === 'viewer' || role === 'reader';
  const st = useStore.getState();
  if (st.readOnly !== on) st.setReadOnly(on, cloudText(useLocale.getState().locale, 'ro.blocked'));
}

export function startCloudRuntime(): () => void {
  syncReadOnly();
  const unsubReadOnly = useCloud.subscribe(syncReadOnly);
  const onBeforeUnload = (e: BeforeUnloadEvent) => {
    if (anyUnsynced() || (useCloud.getState().guestBlocked && guestEdited)) { e.preventDefault(); e.returnValue = ''; }
  };
  window.addEventListener('beforeunload', onBeforeUnload);
  if (!signedIn()) return () => { unsubReadOnly(); window.removeEventListener('beforeunload', onBeforeUnload); };

  monitor = new HealthMonitor({
    fetch: (...a) => fetch(...a),
    setTimeout: (f, ms) => window.setTimeout(f, ms),
    clearTimeout: (id) => window.clearTimeout(id as number),
    isOnline: () => navigator.onLine !== false,
    isVisible: () => document.visibilityState !== 'hidden',
  }, (h) => {
    set({ health: h });
    if (h === 'online') for (const e of engines.values()) e.resume();
  });
  monitor.start();
  const onOnline = () => void monitor?.check();
  const onOffline = () => monitor?.wentOffline();
  const onVisibility = () => {
    monitor?.visibilityChanged();
    // Leaving the tab: send what is waiting instead of waiting for the debounce.
    if (document.visibilityState === 'hidden') for (const e of engines.values()) if (e.hasUnsynced()) void e.flush();
  };
  window.addEventListener('online', onOnline);
  window.addEventListener('offline', onOffline);
  document.addEventListener('visibilitychange', onVisibility);
  if ('BroadcastChannel' in window) {
    channel = new BroadcastChannel('dac-cloud');
    channel.onmessage = (ev: MessageEvent<{ type: string; id: string; version: number; tab: string }>) => {
      const m = ev.data;
      if (m?.type !== 'saved' || m.tab === tabId) return;
      const e = engines.get(m.id);
      if (e && activeId === m.id && e.remoteVersion(m.id, m.version) === 'reload') void reloadActive(m.id);
      void refreshWorkspaceSoon();
    };
  }
  return () => {
    monitor?.stop();
    monitor = null;
    channel?.close();
    channel = null;
    window.removeEventListener('beforeunload', onBeforeUnload);
    window.removeEventListener('online', onOnline);
    window.removeEventListener('offline', onOffline);
    document.removeEventListener('visibilitychange', onVisibility);
  };
}

let refreshTimer: number | undefined;
function refreshWorkspaceSoon() {
  window.clearTimeout(refreshTimer);
  refreshTimer = window.setTimeout(() => void refreshWorkspace(), 1500);
}

export function checkHealthNow() { void monitor?.check(); }

/* ------------------------------------------------------------------ cloud documents */

function makeEngine(): SyncEngine {
  const engine: SyncEngine = new SyncEngine({
    api: {
      ...cloudApi,
      // No project yet (projects not loaded): wait and retry like a network problem.
      createDiagram: (req) => (req.projectId ? cloudApi.createDiagram(req) : Promise.reject(new CloudError('network', 'network'))),
    },
    setTimeout: (f, ms) => window.setTimeout(f, ms),
    clearTimeout: (id) => window.clearTimeout(id as number),
    now: () => Date.now(),
    uuid: () => crypto.randomUUID(),
    lock: typeof navigator !== 'undefined' && navigator.locks ? (name, fn) => navigator.locks.request(name, () => fn()) : undefined,
    announce: (id, version) => channel?.postMessage({ type: 'saved', id, version, tab: tabId }),
    onFailure: (k) => monitor?.reportFailure(k),
    onSuccess: () => monitor?.reportSuccess(),
  }, (s) => onEngineStatus(engine, s));
  return engine;
}

function onEngineStatus(engine: SyncEngine, s: SyncStatus) {
  const doc = engine.current;
  if (!doc) return;
  if (doc.id === activeId) {
    const a = useCloud.getState().active;
    set({ sync: s, active: { id: doc.id, projectId: doc.projectId, role: doc.role, exists: doc.version > 0 } });
    if (s.state === 'saved' && (!a?.exists || a.projectId !== doc.projectId)) refreshWorkspaceSoon();
    else if (s.state === 'saved') patchMeta(doc.id, doc.version);
    return;
  }
  // A diagram saving in the background.
  const bg = useCloud.getState().background.filter((b) => b.id !== doc.id);
  if (!engine.hasUnsynced()) {
    engine.detach();
    engines.delete(doc.id);
    set({ background: bg });
    refreshWorkspaceSoon();
  } else {
    const name = engine.unsavedContent()?.name ?? '';
    set({ background: [...bg, { id: doc.id, name, status: s } satisfies BackgroundDoc] });
  }
}

/** Keeps the panel's version and date current without refetching everything. */
function patchMeta(id: string, version: number) {
  const ws = useCloud.getState().workspace;
  if (!ws) return;
  const name = useStore.getState().diagram.name;
  set({ workspace: { ...ws, projects: ws.projects.map((p) => ({ ...p, diagrams: p.diagrams.map((d) => (d.id === id ? { ...d, version, name, updatedAt: new Date().toISOString() } : d)) })) } });
}

export function anyUnsynced(): boolean {
  for (const e of engines.values()) if (e.hasUnsynced()) return true;
  return false;
}

/** Leaves the open diagram: with unsaved changes it keeps saving in the background. */
function retireActive() {
  if (!activeId) return;
  const e = engines.get(activeId);
  activeId = null;
  if (!e) return;
  // A new diagram that was never saved and has nothing drawn is simply dropped: switching away
  // must not create an empty diagram in the project.
  const blankNew = e.current?.version === 0 && isBlankDiagram(e.unsavedContent());
  if (e.hasUnsynced() && !blankNew) {
    const doc = e.current!;
    set({ background: [...useCloud.getState().background.filter((b) => b.id !== doc.id), { id: doc.id, name: e.unsavedContent()?.name ?? '', status: e.state }] });
    void e.flush();
  } else {
    e.detach();
    engines.delete(e.current?.id ?? '');
  }
}

function defaultTarget(): string | null {
  const s = useCloud.getState();
  const chosen = projectById(s.projectId);
  if (chosen && chosen.role !== 'viewer') return chosen.id;
  return writableProjects().find(hasRoom)?.id ?? writableProjects()[0]?.id ?? null;
}

/** Starts a new cloud diagram from the editor content (created on the first change or an explicit save). */
function adoptAsNew(d: Diagram, schedule: boolean) {
  retireActive();
  const id = crypto.randomUUID();
  const projectId = defaultTarget() ?? '';
  const e = makeEngine();
  engines.set(id, e);
  activeId = id;
  e.attach({ id, projectId, version: 0, role: projectById(projectId)?.role === 'editor' ? 'editor' : 'owner' }, { ...d, id });
  // Give the editor the cloud id (not an edit: no history entry, origin stays 'load').
  useStore.setState((s) => ({ diagram: { ...s.diagram, id } }));
  if (schedule) e.edit({ ...d, id });
}

export async function openCloudDiagram(id: string): Promise<void> {
  if (activeId === id) return;
  const waiting = engines.get(id);
  if (waiting?.hasUnsynced()) {
    // Reopening a diagram whose changes are still saving: show them, not the server copy.
    retireActive();
    activeId = id;
    set({ background: useCloud.getState().background.filter((b) => b.id !== id), sync: waiting.state, active: { id, projectId: waiting.current!.projectId, role: waiting.current!.role, exists: waiting.current!.version > 0 } });
    useStore.getState().load(waiting.unsavedContent()!);
    return;
  }
  const { diagram } = await cloudApi.getDiagram(id);
  retireActive();
  const e = makeEngine();
  engines.set(id, e);
  activeId = id;
  const role = (['owner', 'editor', 'viewer'].includes(diagram.role) ? diagram.role : 'reader') as 'owner' | 'editor' | 'viewer' | 'reader';
  e.attach({ id, projectId: diagram.projectId, version: diagram.version, role });
  set({ projectId: role === 'reader' ? useCloud.getState().projectId : diagram.projectId });
  useStore.getState().load(diagram.content);
}

/** Another tab saved the open diagram and this one has nothing unsaved: show the new version. */
async function reloadActive(id: string) {
  try {
    const { diagram } = await cloudApi.getDiagram(id);
    const e = engines.get(id);
    if (!e || activeId !== id || e.hasUnsynced()) return;
    e.attach({ id, projectId: diagram.projectId, version: diagram.version, role: e.current!.role });
    useStore.getState().load(diagram.content);
  } catch { /* the next save reports any conflict */ }
}

/** Conflict: keep mine (overwrite), take theirs (discard mine), or keep both (save mine as a copy). */
export async function resolveConflict(choice: 'overwrite' | 'discard' | 'copy') {
  const e = activeId ? engines.get(activeId) : undefined;
  if (!e) return;
  if (choice === 'overwrite') return e.resolveConflict('overwrite');
  if (choice === 'copy') {
    const mine = e.unsavedContent() ?? useStore.getState().diagram;
    await e.resolveConflict('discard');
    const copy = { ...mine, name: `${mine.name} (2)` };
    adoptAsNew(copy, true);
    useStore.getState().load({ ...copy, id: activeId! }); // same id: not treated as another document
    return;
  }
  const id = e.current!.id;
  await e.resolveConflict('discard');
  const { diagram } = await cloudApi.getDiagram(id);
  e.attach({ id, projectId: diagram.projectId, version: diagram.version, role: e.current!.role });
  useStore.getState().load(diagram.content);
}

const PROJECT_KEY = 'dac-cloud-project';
function rememberedProject(): string | null {
  try { return localStorage.getItem(PROJECT_KEY); } catch { return null; }
}

/**
 * The user picked a project in the panel. New diagrams go there, and so does the open diagram
 * if it was never saved yet (so "create a project, then draw" saves the drawing in it).
 */
export function chooseProject(projectId: string) {
  set({ projectId });
  try { localStorage.setItem(PROJECT_KEY, projectId); } catch { /* storage blocked: only this visit */ }
  const e = activeId ? engines.get(activeId) : undefined;
  const target = projectById(projectId);
  if (!e?.current || !target || target.role === 'viewer' || !hasRoom(target) || e.current.projectId === projectId) return;
  if (e.current.role === 'reader') return; // someone else's public diagram: it is not ours to move
  if (e.moveNew(projectId)) {
    const a = useCloud.getState().active;
    if (a?.id === e.current.id) set({ active: { ...a, projectId } });
    if (e.hasUnsynced()) e.resume();
  }
}

/** The project chosen for a new diagram was full: send it to another one. */
export function moveUnsavedTo(projectId: string) {
  const e = activeId ? engines.get(activeId) : undefined;
  if (e?.moveNew(projectId)) { set({ projectId }); e.retry(); }
}

export function retrySaving() {
  for (const e of engines.values()) e.retry();
}

/** The open diagram, as a new copy in a project the user can edit (from view-only or a conflict). */
export function saveAsCopy(projectId?: string) {
  const a = useCloud.getState().active;
  // A copy of a private diagram goes only where the user chooses: never silently into a public project.
  if (!projectId && isPrivateSource(a, projectById(a?.projectId ?? '')?.visibility)) {
    set({ dialog: { kind: 'move', reason: 'copy' } });
    return;
  }
  const d = useStore.getState().diagram;
  if (projectId) set({ projectId });
  adoptAsNew({ ...d, name: d.name }, true);
}

export function unsavedBackground(): BackgroundDoc[] { return useCloud.getState().background; }

/* ------------------------------------------------------------------ editor hooks */

let guestEdited = false;
const limitShown = new Set<string>();

/**
 * Called by the studio for every diagram change. `origin` 'load' means a document was opened
 * (template, file, share link, AI result); anything else is an edit.
 */
export function editorChanged(d: Diagram, origin: Origin) {
  if (!signedIn()) return;
  const e = activeId ? engines.get(activeId) : undefined;
  if (origin === 'load') {
    if (e && e.current?.id === d.id) return; // opened by openCloudDiagram / adoptAsNew
    adoptAsNew(d, false);
    return;
  }
  if (!e) { adoptAsNew(d, true); return; }
  e.edit(d);
}

/** Guest mode: save in this browser, within the limit. Never deletes anything to make room. */
export async function guestPersist(d: Diagram, origin: 'load' | 'edit'): Promise<'saved' | 'blocked'> {
  const docs = await listDocs();
  const known = docs.some((m) => m.id === d.id);
  if (known || docs.length < GUEST_DIAGRAM_LIMIT) {
    await saveDoc(d);
    set({ guestBlocked: false, guestCount: known ? docs.length : docs.length + 1 });
    return 'saved';
  }
  set({ guestBlocked: true, guestCount: docs.length });
  if (origin === 'edit') guestEdited = true;
  // Ask once per diagram, when the user actually changes it (opening a template is not creating).
  if (origin === 'edit' && !limitShown.has(d.id) && !useCloud.getState().dialog) {
    limitShown.add(d.id);
    set({ dialog: { kind: 'guestLimit' } });
  }
  return 'blocked';
}

export async function refreshGuestCount() {
  const docs = await listDocs();
  set({ guestCount: docs.length });
}

/** Ctrl+S / Save button. */
export async function saveNow(): Promise<'saved' | 'blocked' | 'sent'> {
  const d = useStore.getState().diagram;
  if (signedIn()) {
    const e = activeId ? engines.get(activeId) : undefined;
    if (!e) adoptAsNew(d, true);
    else if (!e.hasUnsynced() && e.current!.version === 0) e.edit(d);
    await (activeId ? engines.get(activeId)?.flush() : undefined);
    return 'sent';
  }
  return guestPersist(d, 'edit');
}

/** Before the studio replaces the open diagram (New, open another): make sure it is kept. */
export async function persistBeforeSwitch() {
  const d = useStore.getState().diagram;
  if (signedIn()) return; // the engine keeps saving it in the background
  if (d.nodes.length || d.edges.length) await guestPersist(d, 'load').catch(() => {});
}

export function cloudActiveId() { return activeId; }
