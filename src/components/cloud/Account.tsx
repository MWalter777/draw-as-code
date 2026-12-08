'use client';
import { useEffect, useRef, useState } from 'react';
import { FolderInput, Github, LogIn, LogOut, ShieldCheck, Trash2, UserRound } from 'lucide-react';
import { useCloud, hasRoom, writableProjects } from '../../cloud/store';
import { acceptTerms, anyUnsynced, deleteAccount, linkProvider, moveUnsavedTo, signIn, signOut } from '../../cloud/controller';
import { AUTH_PROVIDERS, TERMS_VERSION, type AuthProvider } from '../../cloud/config';
import { useLocale } from '../../store/locale';
import { useStore } from '../../store/diagram';
import { codeOf, downloadDiagram, errorText, LegalLinks, Modal, useCT, Warn } from './common';

const ALL_PROVIDERS = [
  { id: 'google' as const, name: 'Google', icon: <GoogleIcon /> },
  { id: 'github' as const, name: 'GitHub', icon: <Github size={16} /> },
];
/** Only the providers turned on in Supabase (see AUTH_PROVIDERS). */
const PROVIDERS = ALL_PROVIDERS.filter((p) => AUTH_PROVIDERS.includes(p.id));

function GoogleIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 48 48" aria-hidden="true">
      <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z" />
      <path fill="#FF3D00" d="m6.3 14.7 6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
      <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-7.9l-6.5 5C9.5 39.6 16.2 44 24 44z" />
      <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z" />
    </svg>
  );
}

/** "Sign in" for guests; the account menu for signed-in users. Hidden when cloud storage is not configured. */
export function AccountButton() {
  const auth = useCloud((s) => s.auth);
  const ws = useCloud((s) => s.workspace);
  const set = useCloud((s) => s.set);
  const ct = useCT();
  if (auth === 'disabled' && process.env.NODE_ENV === 'development') {
    // Development only: explain why there is no sign-in instead of hiding it silently.
    const hint = 'Sign-in is off: set NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY in .env.local and restart (docs/CLOUD_SETUP.md).';
    return (
      <button className="dac-btn opacity-60" onClick={() => useStore.getState().toast(hint, 'info')} title={hint} aria-label={hint} data-testid="signin-unconfigured">
        <LogIn size={14} /> <span className="dac-label">{ct('acc.signIn')}</span>
      </button>
    );
  }
  if (auth === 'unknown' || auth === 'disabled') return null;
  if (auth === 'guest') {
    return (
      <button className="dac-btn" onClick={() => set({ dialog: { kind: 'signin' } })} title={ct('acc.signIn')} aria-label={ct('acc.signIn')} data-testid="signin-btn">
        <LogIn size={14} /> <span className="dac-label">{ct('acc.signIn')}</span>
      </button>
    );
  }
  const initial = (ws?.user.firstName || ws?.user.email || '?').slice(0, 1).toUpperCase();
  return (
    <button className="grid h-8 w-8 place-items-center rounded-full bg-gradient-to-br from-indigo-500 to-violet-500 text-[13px] font-semibold text-white" onClick={() => set({ dialog: { kind: 'account' } })} title={ct('acc.menu')} aria-label={ct('acc.menu')} data-testid="account-btn">
      {ws ? initial : <UserRound size={15} />}
    </button>
  );
}

export function SignInDialog({ onClose }: { onClose: () => void }) {
  const ct = useCT();
  const locale = useLocale((s) => s.locale);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState(false);
  const unsynced = anyUnsynced() || (useCloud.getState().guestBlocked);
  const go = async (p: AuthProvider, name: string) => {
    setBusy(name);
    setError(false);
    try { await signIn(p); } catch { setBusy(null); setError(true); }
  };
  return (
    <Modal title={ct('acc.signInTitle')} onClose={onClose} width={420} testId="signin-dialog" icon={<ShieldCheck size={18} className="text-[var(--accent)]" />}>
      <p className="mb-4 text-[13.5px] leading-relaxed text-[var(--muted)]">{ct('acc.signInBody')}</p>
      {unsynced && <div className="mb-3"><Warn>{ct('acc.unsyncedWarn')} <button className="ml-1 font-semibold underline" onClick={() => downloadDiagram(useStore.getState().diagram)}>{ct('bn.download')}</button></Warn></div>}
      <div className="grid gap-2">
        {PROVIDERS.map((p) => (
          <button key={p.id} className="dac-btn h-10 justify-center text-[13.5px]" disabled={!!busy} onClick={() => void go(p.id, p.name)} data-testid={`signin-${p.id}`}>
            {p.icon} {busy === p.name ? ct('acc.redirecting', { provider: p.name }) : ct(p.id === 'google' ? 'acc.google' : 'acc.github')}
          </button>
        ))}
      </div>
      {error && <p className="mt-3 text-[12.5px] text-rose-600">{ct('acc.failed')}</p>}
      <p className="mt-4 text-[11.5px] leading-relaxed text-[var(--muted)]"><LegalLinks text={ct('acc.signInNote')} locale={locale} /></p>
    </Modal>
  );
}

export function TermsDialog({ onClose }: { onClose: () => void }) {
  const ct = useCT();
  const locale = useLocale((s) => s.locale);
  const ws = useCloud((s) => s.workspace);
  const [checked, setChecked] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const accept = async () => {
    setBusy(true);
    try { await acceptTerms(); onClose(); } catch (e) { setError(errorText(ct, codeOf(e))); setBusy(false); }
  };
  return (
    <Modal title={ct('terms.title')} onClose={onClose} width={460} testId="terms-dialog">
      {ws?.termsAccepted && ws.termsAccepted !== TERMS_VERSION && <div className="mb-3"><Warn tone="sky">{ct('terms.updated')}</Warn></div>}
      <p className="mb-3 text-[13.5px] leading-relaxed text-[var(--muted)]"><LegalLinks text={ct('terms.body', { version: TERMS_VERSION })} locale={locale} /></p>
      <label className="mb-4 flex cursor-pointer items-start gap-2 text-[13px]">
        <input type="checkbox" className="mt-0.5 h-4 w-4 accent-[var(--accent)]" checked={checked} onChange={(e) => setChecked(e.target.checked)} data-testid="terms-check" />
        {ct('terms.check')}
      </label>
      {error && <p className="mb-2 text-[12.5px] text-rose-600">{error}</p>}
      <div className="flex flex-wrap gap-2">
        <button className="dac-btn dac-btn-primary" disabled={!checked || busy} onClick={() => void accept()} data-testid="terms-accept">{ct('terms.accept')}</button>
        <button className="dac-btn" onClick={onClose}>{ct('terms.later')}</button>
      </div>
      <p className="mt-3 text-[11.5px] text-[var(--muted)]">{ct('terms.laterNote')}</p>
    </Modal>
  );
}

export function AccountDialog({ onClose }: { onClose: () => void }) {
  const ct = useCT();
  const ws = useCloud((s) => s.workspace);
  const set = useCloud((s) => s.set);
  const [confirmOut, setConfirmOut] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [typed, setTyped] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const linked = new Set(ws?.user.providers ?? []);
  const out = () => {
    if (anyUnsynced() && !confirmOut) { setConfirmOut(true); return; }
    void signOut();
  };
  const del = async () => {
    setBusy(true);
    try { await deleteAccount(); } catch (e) { setError(errorText(ct, codeOf(e))); setBusy(false); }
  };
  const name = [ws?.user.firstName, ws?.user.lastName].filter(Boolean).join(' ');
  return (
    <Modal title={ct('acc.menu')} onClose={onClose} width={420} testId="account-dialog">
      <div className="mb-4 rounded-xl border border-[var(--border)] p-3">
        <div className="text-[11.5px] uppercase tracking-wider text-[var(--muted)]">{ct('acc.signedInAs')}</div>
        {name && <div className="text-[14px] font-semibold">{name}</div>}
        <div className="truncate text-[13px]" data-testid="account-email">{ws?.user.email}</div>
      </div>
      <div className="mb-1 text-[12px] font-semibold">{ct('acc.methods')}</div>
      <div className="mb-1 grid gap-1.5">
        {PROVIDERS.map((p) => (
          <div key={p.id} className="flex items-center gap-2 text-[13px]">
            {p.icon} <span className="flex-1">{p.name}</span>
            {linked.has(p.id) ? <span className="text-[12px] text-emerald-600">{ct('acc.linked')}</span>
              : <button className="dac-btn !h-7 text-[12px]" title={ct('acc.linkNote', { provider: p.name })} onClick={() => void linkProvider(p.id).catch((e) => setError(String((e as Error).message)))} data-testid={`link-${p.id}`}>{ct('acc.link', { provider: p.name })}</button>}
          </div>
        ))}
      </div>
      <p className="mb-4 text-[11.5px] text-[var(--muted)]">{ct('acc.linkNote', { provider: PROVIDERS.map((p) => p.name).join(' / ') })}</p>
      <div className="grid gap-2">
        <button className="dac-btn justify-start" onClick={() => set({ dialog: { kind: 'migrate' } })} data-testid="account-move-local"><FolderInput size={14} /> {ct('acc.moveLocal')}</button>
        {confirmOut && <Warn tone="rose">{ct('acc.signOutUnsynced')}</Warn>}
        <button className="dac-btn justify-start" onClick={out} data-testid="signout-btn"><LogOut size={14} /> {ct('acc.signOut')}</button>
        {!deleting ? (
          <button className="dac-btn justify-start !text-rose-600" onClick={() => setDeleting(true)} data-testid="delete-account"><Trash2 size={14} /> {ct('acc.delete')}</button>
        ) : (
          <div className="grid gap-2 rounded-xl border border-rose-300 bg-rose-500/10 p-3 text-[12.5px]">
            <p>{ct('acc.deleteBody')}</p>
            <input className="dac-input" placeholder={ct('acc.deleteType')} value={typed} onChange={(e) => setTyped(e.target.value)} aria-label={ct('acc.deleteType')} data-testid="delete-account-input" />
            <div className="flex gap-2">
              <button className="dac-btn flex-1 justify-center !border-rose-500 !bg-rose-600 !text-white" disabled={typed !== 'DELETE' || busy} onClick={() => void del()} data-testid="delete-account-yes">{ct('acc.deleteNow')}</button>
              <button className="dac-btn flex-1 justify-center" onClick={() => { setDeleting(false); setTyped(''); }}>✕</button>
            </div>
          </div>
        )}
        {error && <p className="text-[12.5px] text-rose-600">{error}</p>}
      </div>
    </Modal>
  );
}

/** The project chosen for a new diagram is full: pick another one with room. */
export function MoveDialog({ onClose }: { onClose: () => void }) {
  const ct = useCT();
  useCloud((s) => s.workspace);
  const options = writableProjects();
  return (
    <Modal title={ct('pj.moveTitle')} onClose={onClose} width={400} testId="move-dialog">
      <div className="grid gap-2">
        {options.map((p) => (
          <button key={p.id} className="dac-card flex items-center gap-2 p-2.5 text-left disabled:opacity-50" disabled={!hasRoom(p)} onClick={() => { moveUnsavedTo(p.id); onClose(); }} data-testid={`move-to-${p.id}`}>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-[13px] font-medium">{p.name}</span>
              <span className="block text-[11.5px] text-[var(--muted)]">{ct(p.visibility === 'public' ? 'pj.public' : 'pj.private')} · {ct('pj.count', { n: p.diagrams.length, max: p.diagramLimit })}</span>
            </span>
            {!hasRoom(p) && <span className="text-[11px] text-[var(--muted)]">{ct('pj.full', { max: p.diagramLimit })}</span>}
          </button>
        ))}
      </div>
    </Modal>
  );
}

/** Shows a message once (e.g. after returning from sign-in). */
export function useOnce(fn: () => void) {
  const done = useRef(false);
  useEffect(() => { if (!done.current) { done.current = true; fn(); } }, [fn]);
}
