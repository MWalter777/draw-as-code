'use client';
import { useEffect, useState } from 'react';
import { Github, Users } from 'lucide-react';
import { browserClient, signIn } from '../../cloud/controller';
import { cloudApi, reportApi } from '../../cloud/client';
import { reportText } from '../../i18n/reports';
import { AUTH_PROVIDERS, TERMS_VERSION } from '../../cloud/config';
import { LegalLinks, errorText, codeOf, useCT } from './common';
import { useLocale } from '../../store/locale';

/** Accept a project or report invitation: sign in (if needed) with the invited address, then accept. */
export function InviteClient({ token, kind = 'project' }: { token: string; kind?: 'project' | 'report' }) {
  const ct = useCT();
  const locale = useLocale((s) => s.locale);
  const isReport = kind === 'report';
  const rt = (k: Parameters<typeof reportText>[1], v?: Record<string, string>) => reportText(locale, k, v);
  const [state, setState] = useState<'loading' | 'signin' | 'ready' | 'busy' | 'done' | 'invalid' | 'error' | 'wrong_account' | 'unverified'>('loading');
  const [email, setEmail] = useState<string | null>(null);
  const [invited, setInvited] = useState<{ email: string | null; project: string | null }>({ email: null, project: null });
  const [projectId, setProjectId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    void browserClient().auth.getUser().then(async ({ data }) => {
      if (!data.user) { setState('signin'); return; }
      setEmail(data.user.email ?? null);
      // Ask first whether this link is for the account that is signed in.
      try {
        const c = isReport ? await reportApi.checkInvitation(token) : await cloudApi.checkInvitation(token);
        setInvited({ email: c.invitedEmail, project: 'reportTitle' in c ? c.reportTitle : c.projectName });
        setState(c.status === 'ok' ? 'ready' : c.status);
      } catch { setState('ready'); /* the accept step reports any problem */ }
    }).catch(() => setState('signin'));
  }, [token, isReport]);

  const switchAccount = async () => {
    await browserClient().auth.signOut({ scope: 'local' }).catch(() => {});
    setEmail(null);
    setState('signin');
  };

  const accept = async () => {
    setState('busy');
    try {
      // Accepting an invitation also records acceptance of the current terms.
      await cloudApi.acceptTerms(TERMS_VERSION);
      if (isReport) setProjectId((await reportApi.acceptInvitation(token)).reportId);
      else setProjectId((await cloudApi.acceptInvitation(token)).projectId);
      setState('done');
    } catch (e) {
      const code = codeOf(e);
      if (code === 'invitation_invalid') setState('invalid');
      else { setError(errorText(ct, code)); setState('error'); }
    }
  };
  const next = `/invite/${token}${isReport ? '?kind=report' : ''}`;

  return (
    <main className="grid min-h-screen place-items-center bg-slate-50 p-4 text-slate-900">
      <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-sm" data-testid="invite-page" aria-live="polite" aria-busy={state === 'loading' || state === 'busy'}>
        <div className="mb-3 flex items-center gap-2"><Users className="text-indigo-600" size={20} /><h1 className="text-xl font-semibold">{isReport ? rt('iv.title') : ct('iv.title')}</h1></div>
        {state === 'loading' && <p className="text-slate-600" role="status">{ct('iv.checking')}</p>}
        {state === 'signin' && (
          <>
            <p className="mb-4 text-[14px] text-slate-600">{ct('iv.body')}</p>
            <div className="grid gap-2">
              <button className="lp-btn justify-center" onClick={() => signIn('google', next).catch(() => setError(ct('acc.failed')))}>{ct('acc.google')}</button>
              {AUTH_PROVIDERS.includes('github') && <button className="lp-btn justify-center" onClick={() => signIn('github', next).catch(() => setError(ct('acc.failed')))}><Github size={16} /> {ct('acc.github')}</button>}
            </div>
            {error && <p className="mt-3 text-[13px] text-rose-600">{error}</p>}
          </>
        )}
        {state === 'wrong_account' && (
          <div className="grid gap-3" data-testid="invite-wrong-account">
            <p className="rounded-lg border border-amber-300 bg-amber-50 p-3 text-[14px] text-amber-900">{ct('iv.wrongAccount', { invited: invited.email ?? '', email: email ?? '' })}</p>
            <button className="lp-btn lp-btn-primary justify-center" onClick={() => void switchAccount()} data-testid="invite-switch">{ct('iv.switch')}</button>
          </div>
        )}
        {state === 'unverified' && <p className="rounded-lg border border-amber-300 bg-amber-50 p-3 text-[14px] text-amber-900" data-testid="invite-unverified">{ct('iv.unverified')}</p>}
        {(state === 'ready' || state === 'busy' || state === 'error') && (
          <>
            {invited.project && <p className="mb-2 text-[14px] text-slate-700">{isReport ? rt('iv.report', { name: invited.project }) : ct('iv.project', { name: invited.project })}</p>}
            <p className="mb-2 text-[14px] text-slate-600">{ct('acc.signedInAs')} <b>{email}</b></p>
            <p className="mb-4 text-[12.5px] text-slate-500"><LegalLinks text={ct('iv.terms')} locale={locale} /></p>
            <button className="lp-btn lp-btn-primary" disabled={state === 'busy'} onClick={() => void accept()} data-testid="invite-accept">{ct('iv.accept')}</button>
            {error && <p className="mt-3 text-[13px] text-rose-600">{error}</p>}
          </>
        )}
        {state === 'done' && (
          <>
            <p className="mb-4 text-[14px] text-emerald-700">{isReport ? rt('iv.accepted') : ct('iv.accepted')}</p>
            <a className="lp-btn lp-btn-primary" href={isReport ? `/reports/${projectId}` : `/app?project=${projectId}`} data-testid="invite-open">{isReport ? rt('iv.open') : ct('iv.open')}</a>
          </>
        )}
        {state === 'invalid' && <p className="text-[14px] text-rose-700" data-testid="invite-invalid">{ct('iv.invalid')}</p>}
      </div>
    </main>
  );
}
