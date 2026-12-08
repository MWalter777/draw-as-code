'use client';
import { useEffect, useMemo, useState } from 'react';
import { ChevronDown, Copy, ExternalLink, FilePlus2, FolderInput, FolderPlus, Globe2, Lock, Pencil, Trash2, Users, X } from 'lucide-react';
import { useCloud, hasRoom } from '../../cloud/store';
import { chooseProject, cloudActiveId, openCloudDiagram, refreshWorkspace, saveAsCopy } from '../../cloud/controller';
import { cloudApi } from '../../cloud/client';
import { MAX_COLLABORATORS, MAX_PROJECTS, formatBytes } from '../../cloud/limits';
import type { CloudProject, Collaborator, Visibility } from '../../cloud/types';
import { listDocs } from '../../store/persist';
import { useLocale } from '../../store/locale';
import { useStore } from '../../store/diagram';
import { emptyDiagram } from '../../model/types';
import { tr } from '../../i18n';
import { codeOf, errorText, Modal, useCT, Warn } from './common';

/** The "My projects" tab for signed-in users: every project with its diagrams, and local diagrams to move. */
export function ProjectsPanel() {
  const ws = useCloud((s) => s.workspace);
  const wsError = useCloud((s) => s.workspaceError);
  const projectId = useCloud((s) => s.projectId);
  const ct = useCT();
  const set = useCloud((s) => s.set);
  const [creating, setCreating] = useState(false);
  const [localCount, setLocalCount] = useState(0);
  // The current project can be folded away; choosing another project opens that one.
  const [collapsed, setCollapsed] = useState<string | null>(null);

  useEffect(() => { void listDocs().then((d) => setLocalCount(d.length)); }, []);

  if (!ws) {
    return (
      <div className="p-3 text-[12.5px] text-[var(--muted)]" data-testid="projects-panel">
        {wsError ? <>{ct('pj.loadFailed')} <button className="underline" onClick={() => void refreshWorkspace()}>{ct('st.retry')}</button></> : ct('pj.loading')}
      </div>
    );
  }

  const own = ws.projects.filter((p) => p.role === 'owner');
  const shared = ws.projects.filter((p) => p.role !== 'owner');
  const currentId = (ws.projects.find((p) => p.id === projectId) ?? ws.projects[0])?.id;
  const header = (id: string) => {
    if (id === currentId) setCollapsed((c) => (c === id ? null : id));
    else { setCollapsed(null); chooseProject(id); }
  };

  return (
    <div className="grid gap-3 p-3" data-testid="projects-panel">
      <div className="grid gap-1">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-[15px] font-semibold">{ct('pj.myProjects')}</h2>
          <button className="dac-btn !h-7 !px-2 text-[12px]" disabled={own.length >= MAX_PROJECTS} title={own.length >= MAX_PROJECTS ? ct('pj.limit') : ct('pj.newProject')} onClick={() => setCreating(!creating)} data-testid="project-new"><FolderPlus size={13} /> {ct('pj.newProject')}</button>
        </div>
        <p className="text-[11.5px] text-[var(--muted)]">{ct('pj.myProjectsHint')} <span className="tabular-nums">{ct('pj.title')}: {own.length}/{MAX_PROJECTS}</span></p>
        <a className="inline-flex items-center gap-1 text-[12px] font-medium text-[var(--accent)] underline" href="/projects" data-testid="projects-page-link"><ExternalLink size={12} aria-hidden="true" /> {ct('mp.viewAll')}</a>
        {own.length >= MAX_PROJECTS && <p className="text-[11px] text-[var(--muted)]">{ct('pj.limit')}</p>}
        {creating && <NewProjectForm onDone={(p) => { setCreating(false); if (p) chooseProject(p.id); }} />}
      </div>

      <ul className="grid gap-2" data-testid="project-list">
        {own.map((p) => <ProjectSection key={p.id} project={p} open={p.id === currentId && collapsed !== p.id} onHeader={() => header(p.id)} />)}
      </ul>
      {shared.length > 0 && (
        <>
          <div className="text-[10.5px] font-semibold uppercase tracking-wider text-[var(--muted)]">{ct('pj.shared')}</div>
          <ul className="grid gap-2">
            {shared.map((p) => <ProjectSection key={p.id} project={p} open={p.id === currentId && collapsed !== p.id} onHeader={() => header(p.id)} />)}
          </ul>
        </>
      )}

      {localCount > 0 && (
        <div className="grid gap-1.5 rounded-xl border border-dashed border-[var(--border)] p-2.5" data-testid="local-diagrams">
          <div className="text-[10.5px] font-semibold uppercase tracking-wider text-[var(--muted)]">{ct('pj.local')}</div>
          <p className="text-[12px] text-[var(--muted)]">{ct('pj.localCount', { n: localCount })}</p>
          <button className="dac-btn justify-center" onClick={() => set({ dialog: { kind: 'migrate' } })} data-testid="open-migrate"><FolderInput size={14} /> {ct('pj.moveLocal')}</button>
        </div>
      )}
    </div>
  );
}

/** One project: a header that selects it and, when selected, its settings and diagrams. */
function ProjectSection({ project: p, open, onHeader }: { project: CloudProject; open: boolean; onHeader: () => void }) {
  const active = useCloud((s) => s.active);
  const ct = useCT();
  const locale = useLocale((s) => s.locale);
  const [msg, setMsg] = useState<string | null>(null);
  const fmt = useMemo(() => new Intl.DateTimeFormat(locale, { dateStyle: 'short', timeStyle: 'short' }), [locale]);
  const unsavedHere = !!active && !active.exists && active.projectId === p.id;

  const newDiagram = () => {
    chooseProject(p.id);
    // A blank diagram becomes a cloud diagram in this project with the first change.
    useStore.getState().load(emptyDiagram(tr('app.untitled')));
  };
  const openDiagram = async (id: string) => {
    setMsg(null);
    try { await openCloudDiagram(id); useStore.getState().set({ leftOpen: false }); } catch (e) { setMsg(errorText(ct, codeOf(e))); }
  };
  const remove = async (id: string) => {
    try {
      await cloudApi.deleteDiagram(id);
      if (cloudActiveId() === id) useStore.getState().load(emptyDiagram(tr('app.untitled')));
      await refreshWorkspace();
    } catch (e) { setMsg(errorText(ct, codeOf(e))); }
  };

  return (
    <li className={`grid gap-2 rounded-xl border p-1.5 ${open ? 'border-[var(--accent)]' : 'border-[var(--border)]'}`} data-testid={`project-${p.isDefault ? 'default' : p.id}`} data-open={open}>
      <button className={`flex w-full items-center gap-2 rounded-lg px-1.5 py-1 text-left hover:bg-[var(--hover)] ${open ? 'bg-[var(--accent-soft)]' : ''}`} onClick={onHeader} aria-expanded={open} title={ct('pj.selectProject', { name: p.name })} data-testid="project-header">
        {p.visibility === 'public' ? <Globe2 size={14} className="shrink-0 text-sky-600" /> : <Lock size={14} className="shrink-0 text-violet-600" />}
        <span className="min-w-0 flex-1 truncate text-[13px] font-semibold">{p.name}</span>
        <span className="shrink-0 text-[11px] tabular-nums text-[var(--muted)]">{p.diagrams.length}/{p.diagramLimit}</span>
        <ChevronDown size={14} className={`shrink-0 transition ${open ? 'rotate-180' : ''}`} />
      </button>
      {open && (
        <div className="grid gap-2 px-1 pb-1">
          <ProjectCard project={p} />
          <button className="dac-btn w-full justify-center" disabled={p.role === 'viewer' || !hasRoom(p)} onClick={newDiagram} data-testid="cloud-new-diagram">
            <FilePlus2 size={14} /> {ct('pj.newDiagram')}
          </button>
          {!hasRoom(p) && p.role !== 'viewer' && <p className="text-[11px] text-amber-700 dark:text-amber-300" data-testid="project-full">{ct('pj.full', { max: p.diagramLimit })}</p>}
          {p.diagrams.length === 0 && !unsavedHere && <p className="text-[12px] text-[var(--muted)]">{ct('pj.empty')}</p>}
          <ul className="grid grid-cols-[minmax(0,1fr)] gap-1.5" data-testid="cloud-list">
            {p.diagrams.map((d) => (
              <DiagramRow key={d.id} name={d.name} sub={`${formatBytes(d.sizeBytes)} · ${fmt.format(new Date(d.updatedAt))}`} isOpen={active?.id === d.id}
                openLabel={ct('pj.open')} onOpen={() => void openDiagram(d.id)}
                onDelete={p.role === 'owner' ? () => void remove(d.id) : undefined} confirmText={ct('pj.deleteDiagramConfirm', { name: d.name })} deleteLabel={ct('pj.deleteDiagram')} />
            ))}
            {unsavedHere && (
              <li className="dac-card flex items-center gap-2 border-dashed px-2.5 py-2 text-[12px] ring-2 ring-[var(--accent)]" data-testid="cloud-unsaved-item">
                <span className="min-w-0 flex-1 truncate font-medium">{useStore.getState().diagram.name}</span>
                <span className="text-amber-700 dark:text-amber-300">{ct('pj.unsavedHere')}</span>
              </li>
            )}
          </ul>
          <p className="text-[11px] text-[var(--muted)]">{ct('pj.sizeLimit')}</p>
          {active && active.role === 'reader' && <button className="dac-btn" onClick={() => saveAsCopy(p.id)}>{ct('bn.saveCopy')}</button>}
          {msg && <Warn tone="rose">{msg}</Warn>}
        </div>
      )}
    </li>
  );
}

function ProjectCard({ project: p }: { project: CloudProject }) {
  const ct = useCT();
  const set = useCloud((s) => s.set);
  const [mode, setMode] = useState<null | 'rename' | 'public' | 'delete'>(null);
  const [value, setValue] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const owner = p.role === 'owner';
  const run = async (fn: () => Promise<unknown>) => {
    setError(null);
    try { await fn(); setMode(null); await refreshWorkspace(); } catch (e) { setError(errorText(ct, codeOf(e))); }
  };
  const link = `${location.origin}/p/${p.id}`;
  return (
    <div className="grid gap-2 rounded-xl border border-[var(--border)] p-2.5 text-[12px]" data-testid="project-card" data-visibility={p.visibility}>
      <div className="flex flex-wrap items-center gap-1.5">
        <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold ${p.visibility === 'public' ? 'bg-sky-500/15 text-sky-700 dark:text-sky-300' : 'bg-violet-500/15 text-violet-700 dark:text-violet-300'}`} data-testid="project-visibility">
          {p.visibility === 'public' ? <Globe2 size={11} /> : <Lock size={11} />} {ct(p.visibility === 'public' ? 'pj.public' : 'pj.private')}
        </span>
        <span className="tabular-nums text-[var(--muted)]" data-testid="project-count">{ct('pj.count', { n: p.diagrams.length, max: p.diagramLimit })}</span>
        <span className="ml-auto text-[11px] text-[var(--muted)]">{ct(p.role === 'owner' ? 'pj.owner' : p.role === 'editor' ? 'pj.editor' : 'pj.viewer')}</span>
      </div>
      <p className="text-[11.5px] leading-snug text-[var(--muted)]">{p.isDefault ? ct('pj.default') : p.visibility === 'public' ? ct('pj.publicHint') : ct('pj.privateHint')}</p>
      {owner && <p className="text-[11.5px] leading-snug text-[var(--muted)]"><Users size={11} className="mr-1 inline" />{ct('pj.teamHint')}</p>}
      <div className="flex flex-wrap gap-1">
        {p.visibility === 'public' && (
          <>
            <a className="dac-btn !h-7 !px-2 text-[11.5px]" href={link} target="_blank" rel="noopener"><ExternalLink size={12} /> {ct('pj.publicPage')}</a>
            <button className="dac-btn !h-7 !px-2 text-[11.5px]" onClick={() => { void navigator.clipboard.writeText(link).then(() => { setCopied(true); setTimeout(() => setCopied(false), 1500); }); }}><Copy size={12} /> {copied ? ct('pj.linkCopied') : ct('pj.copyLink')}</button>
          </>
        )}
        {owner && <button className="dac-btn !h-7 !px-2 text-[11.5px] !border-[var(--accent)] !text-[var(--accent)]" title={ct('pj.teamHint')} onClick={() => set({ dialog: { kind: 'collaborators', projectId: p.id } })} data-testid="project-collaborators"><Users size={12} /> {ct('pj.collaborators')}</button>}
        {owner && !p.isDefault && <button className="dac-btn !h-7 !px-2 text-[11.5px]" onClick={() => { setMode('rename'); setValue(p.name); }}><Pencil size={12} /> {ct('pj.rename')}</button>}
        {owner && !p.isDefault && (p.visibility === 'public'
          ? <button className="dac-btn !h-7 !px-2 text-[11.5px]" onClick={() => void run(() => cloudApi.updateProject(p.id, { visibility: 'private' }))} data-testid="project-make-private"><Lock size={12} /> {ct('pj.makePrivate')}</button>
          : <button className="dac-btn !h-7 !px-2 text-[11.5px]" onClick={() => setMode('public')} data-testid="project-make-public"><Globe2 size={12} /> {ct('pj.makePublic')}</button>)}
        {owner && !p.isDefault && <button className="dac-btn !h-7 !px-2 text-[11.5px] hover:!text-rose-600" onClick={() => { setMode('delete'); setValue(''); }} data-testid="project-delete"><Trash2 size={12} /> {ct('pj.delete')}</button>}
      </div>
      {mode === 'rename' && (
        <form className="flex gap-1" onSubmit={(e) => { e.preventDefault(); void run(() => cloudApi.updateProject(p.id, { name: value })); }}>
          <input className="dac-input h-8 flex-1" value={value} maxLength={80} onChange={(e) => setValue(e.target.value)} aria-label={ct('pj.name')} autoFocus />
          <button className="dac-btn !h-8" type="submit">{tr('common.save')}</button>
          <button className="dac-icon-btn" type="button" onClick={() => setMode(null)} aria-label={tr('common.cancel')}><X size={14} /></button>
        </form>
      )}
      {mode === 'public' && (
        <Warn testId="make-public-confirm">
          {ct('pj.makePublicConfirm', { name: p.name, n: p.diagrams.length })}
          <span className="mt-2 flex gap-1.5">
            <button className="dac-btn !h-7" onClick={() => void run(() => cloudApi.updateProject(p.id, { visibility: 'public' }))} data-testid="make-public-yes">{ct('pj.makePublic')}</button>
            <button className="dac-btn !h-7" onClick={() => setMode(null)}>{tr('common.cancel')}</button>
          </span>
        </Warn>
      )}
      {mode === 'delete' && (
        <Modal title={ct('pj.delete')} onClose={() => { setMode(null); setError(null); }} width={440} testId="project-delete-dialog" icon={<Trash2 size={18} className="text-rose-600" />}>
          <form className="grid gap-3" onSubmit={(e) => { e.preventDefault(); if (value.trim() === p.name) void run(() => cloudApi.deleteProject(p.id, value)); }}>
            <p className="text-[13.5px] leading-relaxed">{ct('pj.deleteConfirm', { name: p.name, n: p.diagrams.length })}</p>
            <input className="dac-input h-10 w-full text-[14px]" value={value} onChange={(e) => setValue(e.target.value)} placeholder={p.name} aria-label={ct('pj.name')} autoFocus data-testid="project-delete-input" />
            {error && <p className="text-[12.5px] text-rose-600">{error}</p>}
            <div className="flex justify-end gap-2">
              <button className="dac-btn h-10" type="button" onClick={() => setMode(null)}>{tr('common.cancel')}</button>
              <button className="dac-btn h-10 !border-rose-500 !bg-rose-600 !text-white disabled:opacity-50" type="submit" disabled={value.trim() !== p.name} data-testid="project-delete-yes"><Trash2 size={14} /> {ct('pj.delete')}</button>
            </div>
          </form>
        </Modal>
      )}
      {error && mode !== 'delete' && <p className="text-rose-600">{error}</p>}
    </div>
  );
}

function NewProjectForm({ onDone }: { onDone: (p?: CloudProject) => void }) {
  const ct = useCT();
  const [name, setName] = useState('');
  const [vis, setVis] = useState<Visibility>('private');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const submit = async () => {
    setBusy(true);
    setError(null);
    try {
      const { project } = await cloudApi.createProject(name, vis);
      await refreshWorkspace();
      onDone(project);
    } catch (e) { setError(errorText(ct, codeOf(e))); setBusy(false); }
  };
  return (
    <form className="grid gap-2 rounded-xl border border-[var(--border)] p-2.5 text-[12px]" onSubmit={(e) => { e.preventDefault(); void submit(); }} data-testid="new-project-form">
      <input className="dac-input h-8" value={name} maxLength={80} onChange={(e) => setName(e.target.value)} placeholder={ct('pj.name')} aria-label={ct('pj.name')} autoFocus data-testid="new-project-name" />
      <fieldset className="grid gap-1">
        <legend className="mb-1 font-medium">{ct('pj.visibility')}</legend>
        {(['private', 'public'] as const).map((v) => (
          <label key={v} className="flex cursor-pointer items-start gap-2">
            <input type="radio" name="vis" className="mt-0.5 accent-[var(--accent)]" checked={vis === v} onChange={() => setVis(v)} data-testid={`new-project-${v}`} />
            <span><b>{ct(v === 'public' ? 'pj.public' : 'pj.private')}</b> · <span className="text-[var(--muted)]">{ct(v === 'public' ? 'pj.publicHint' : 'pj.privateHint')}</span></span>
          </label>
        ))}
      </fieldset>
      {error && <p className="text-rose-600">{error}</p>}
      <div className="flex gap-1.5">
        <button className="dac-btn dac-btn-primary !h-8" disabled={!name.trim() || busy} type="submit" data-testid="new-project-create">{ct('pj.create')}</button>
        <button className="dac-btn !h-8" type="button" onClick={() => onDone()}>{tr('common.cancel')}</button>
      </div>
    </form>
  );
}

function DiagramRow({ name, sub, isOpen, openLabel, onOpen, onDelete, confirmText, deleteLabel }: { name: string; sub: string; isOpen: boolean; openLabel: string; onOpen: () => void; onDelete?: () => void; confirmText: string; deleteLabel: string }) {
  const [confirm, setConfirm] = useState(false);
  return (
    <li className={`dac-card grid gap-1.5 py-2 pl-2.5 pr-1 ${isOpen ? 'ring-2 ring-[var(--accent)]' : ''}`} data-testid="cloud-item">
      <div className="flex min-w-0 items-center gap-1.5">
        <button className="min-w-0 flex-1 text-left" onClick={onOpen} aria-current={isOpen ? 'true' : undefined}>
          <span className="block truncate text-[12.5px] font-medium">{name}</span>
          <span className="block truncate text-[10.5px] text-[var(--muted)]">{isOpen ? `${openLabel} · ` : ''}{sub}</span>
        </button>
        {onDelete && <button className="dac-icon-btn !h-7 !w-7 hover:!text-rose-500" title={deleteLabel} aria-label={deleteLabel} onClick={() => setConfirm(true)} data-testid="cloud-delete"><Trash2 size={14} /></button>}
      </div>
      {confirm && onDelete && (
        <Modal title={deleteLabel} onClose={() => setConfirm(false)} width={420} testId="diagram-delete-dialog" icon={<Trash2 size={18} className="text-rose-600" />}>
          <p className="mb-4 text-[13.5px] leading-relaxed">{confirmText}</p>
          <div className="flex justify-end gap-2">
            <button className="dac-btn h-10" onClick={() => setConfirm(false)} autoFocus>{tr('common.cancel')}</button>
            <button className="dac-btn h-10 !border-rose-500 !bg-rose-600 !text-white" onClick={() => { setConfirm(false); onDelete(); }} data-testid="cloud-delete-yes"><Trash2 size={14} /> {tr('common.delete')}</button>
          </div>
        </Modal>
      )}
    </li>
  );
}

export function CollaboratorsDialog({ projectId, onClose }: { projectId: string; onClose: () => void }) {
  const ct = useCT();
  const project = useCloud((s) => s.workspace?.projects.find((p) => p.id === projectId));
  const [list, setList] = useState<Collaborator[] | null>(null);
  const [email, setEmail] = useState('');
  const [role, setRole] = useState<'viewer' | 'editor'>('viewer');
  const [link, setLink] = useState<{ url: string; email: string; renewed?: boolean } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const load = () => cloudApi.collaborators(projectId).then((r) => setList(r.collaborators)).catch((e) => setError(errorText(ct, codeOf(e))));
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { void load(); }, [projectId]);
  const act = async (fn: () => Promise<unknown>) => {
    setError(null);
    try { await fn(); await load(); } catch (e) { setError(codeOf(e) === 'invalid' ? ct('co.already') : errorText(ct, codeOf(e))); }
  };
  const full = (list?.length ?? 0) >= MAX_COLLABORATORS;
  return (
    <Modal title={ct('co.title', { name: project?.name ?? '' })} onClose={onClose} width={480} testId="collaborators-dialog">
      <p className="mb-3 text-[12.5px] text-[var(--muted)]">{ct('co.note')}</p>
      <ul className="mb-3 grid gap-1.5">
        {list?.length === 0 && <li className="text-[12.5px] text-[var(--muted)]">{ct('co.none')}</li>}
        {list?.map((c) => (
          <li key={c.userId ?? c.invitationId} className="flex items-center gap-2 rounded-lg border border-[var(--border)] px-2.5 py-1.5 text-[12.5px]">
            <span className="min-w-0 flex-1 truncate">{c.email}</span>
            {c.kind === 'invitation' ? <span className="text-[11px] text-amber-700 dark:text-amber-300">{ct('co.pending')} · {ct(c.role === 'editor' ? 'pj.editor' : 'pj.viewer')}</span> : (
              <select className="dac-input h-7 text-[12px]" value={c.role} onChange={(e) => void act(() => cloudApi.setRole(projectId, c.userId!, e.target.value as 'viewer' | 'editor'))} aria-label={ct('co.role')}>
                <option value="viewer">{ct('pj.viewer')}</option>
                <option value="editor">{ct('pj.editor')}</option>
              </select>
            )}
            {c.kind === 'invitation' && (
              <button className="dac-btn !h-7 text-[11.5px]" title={ct('co.copyHint')} onClick={() => void act(async () => { const r = await cloudApi.renewInvitation(projectId, c.invitationId!); setLink({ url: r.inviteUrl, email: r.email, renewed: true }); await navigator.clipboard?.writeText(r.inviteUrl).catch(() => {}); })} data-testid="invite-copy"><Copy size={12} /> {ct('co.copy')}</button>
            )}
            <button className="dac-btn !h-7 text-[11.5px]" onClick={() => void act(() => (c.kind === 'invitation' ? cloudApi.revokeInvitation(projectId, c.invitationId!) : cloudApi.removeMember(projectId, c.userId!)))}>{ct(c.kind === 'invitation' ? 'co.revoke' : 'co.remove')}</button>
          </li>
        ))}
      </ul>
      <form className="grid gap-2.5 rounded-xl border border-[var(--border)] p-3" onSubmit={(e) => { e.preventDefault(); void act(async () => { const r = await cloudApi.invite(projectId, email, role); setLink({ url: r.inviteUrl, email }); setEmail(''); }); }}>
        <label className="text-[13.5px] font-semibold" htmlFor="invite-email">{ct('co.invite')}</label>
        <input id="invite-email" className="dac-input block h-10 w-full px-3 text-[14px]" type="email" required autoComplete="off" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="name@example.com" disabled={full} data-testid="invite-email" />
        <div className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-2">
          <label className="text-[13px]" htmlFor="invite-role">{ct('co.role')}</label>
          <select id="invite-role" className="dac-input h-10 w-full text-[13.5px]" value={role} onChange={(e) => setRole(e.target.value as 'viewer' | 'editor')} disabled={full}>
            <option value="viewer">{ct('pj.viewer')}</option>
            <option value="editor">{ct('pj.editor')}</option>
          </select>
        </div>
        <button className="dac-btn dac-btn-primary h-10 w-full justify-center text-[14px]" type="submit" disabled={full || !email} data-testid="invite-send">{ct('co.send')}</button>
        <p className="text-[11.5px] text-[var(--muted)]">{ct('co.limit', { max: MAX_COLLABORATORS })}</p>
      </form>
      {link && (
        <div className="mt-3"><Warn tone="sky">
          {ct(link.renewed ? 'co.renewed' : 'co.created', { email: link.email })}
          <span className="mt-2 flex gap-1.5">
            <input className="dac-input h-8 min-w-0 flex-1 font-mono text-[11px]" readOnly value={link.url} onFocus={(e) => e.target.select()} data-testid="invite-link" />
            <button className="dac-btn !h-8" onClick={() => void navigator.clipboard.writeText(link.url)}><Copy size={12} /></button>
          </span>
        </Warn></div>
      )}
      {error && <p className="mt-2 text-[12.5px] text-rose-600">{error}</p>}
    </Modal>
  );
}
