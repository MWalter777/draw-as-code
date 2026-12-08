'use client';
import { useEffect, useState } from 'react';
import { Copy, Globe2, Lock, Share2, Trash2, UserPlus } from 'lucide-react';
import { reportApi } from '../../cloud/client';
import { PLANS } from '../../modules/plans/entitlements';
import type { CloudReport, Collaborator, Visibility } from '../../cloud/types';
import { Modal } from '../cloud/common';
import { reportError, useRT } from '../site/useSite';

const MAX = PLANS.free.maxReportCollaborators;

/** Owner only: who can read the report (public or private) and its team of up to 3 people. */
export function ShareReportDialog({ report, onClose, onVisibility }: { report: CloudReport; onClose: () => void; onVisibility: (v: Visibility) => void }) {
  const t = useRT();
  const [people, setPeople] = useState<Collaborator[] | null>(null);
  const [email, setEmail] = useState('');
  const [role, setRole] = useState<'viewer' | 'editor'>('viewer');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ text: string; link?: string; tone: 'ok' | 'error' } | null>(null);

  const reload = () => reportApi.collaborators(report.id).then((r) => setPeople(r.collaborators)).catch((e) => setMessage({ text: reportError(t, e), tone: 'error' }));
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { void reload(); }, [report.id]);

  const act = async (fn: () => Promise<unknown>) => {
    setBusy(true);
    try { await fn(); } catch (e) { setMessage({ text: reportError(t, e), tone: 'error' }); } finally { setBusy(false); }
  };
  const copy = async (link: string) => { try { await navigator.clipboard.writeText(link); } catch { /* the link stays visible to copy by hand */ } };

  const invite = () => act(async () => {
    const r = await reportApi.invite(report.id, email.trim(), role);
    await copy(r.inviteUrl);
    setMessage({ text: t('sh.created', { email: email.trim() }), link: r.inviteUrl, tone: 'ok' });
    setEmail('');
    await reload();
  });
  const renew = (c: Collaborator) => act(async () => {
    const r = await reportApi.renewInvitation(report.id, c.invitationId!);
    await copy(r.inviteUrl);
    setMessage({ text: t('sh.copied', { email: r.email }), link: r.inviteUrl, tone: 'ok' });
  });
  const setVisibility = (v: Visibility) => act(async () => { await reportApi.setVisibility(report.id, v); onVisibility(v); });

  const full = (people?.length ?? 0) >= MAX;

  return (
    <Modal title={t('sh.title', { title: report.title })} onClose={onClose} width={560} testId="report-share-dialog" icon={<Share2 size={18} className="text-indigo-600" />}>
      <fieldset className="mb-5">
        <legend className="mb-1.5 text-[13px] font-semibold">{t('sh.audience')}</legend>
        <div className="grid gap-2 sm:grid-cols-2">
          {(['private', 'public'] as const).map((v) => (
            <label key={v} className={`flex cursor-pointer gap-2.5 rounded-xl border p-3 text-[13px] ${report.visibility === v ? 'border-[var(--accent)] bg-[var(--accent-soft)]' : 'border-[var(--border)]'}`}>
              <input type="radio" name="rp-vis" checked={report.visibility === v} disabled={busy} onChange={() => void setVisibility(v)} className="mt-0.5" data-testid={`report-vis-${v}`} />
              <span>
                <span className="flex items-center gap-1.5 font-semibold">{v === 'public' ? <Globe2 size={14} aria-hidden="true" /> : <Lock size={14} aria-hidden="true" />} {t(`vis.${v}`)}</span>
                <span className="block text-[12.5px] text-[var(--muted)]">{t(v === 'public' ? 'vis.publicHint' : 'vis.privateHint')}</span>
              </span>
            </label>
          ))}
        </div>
      </fieldset>

      <h3 className="mb-1.5 text-[13px] font-semibold">{t('sh.people')}</h3>
      <p className="mb-2 text-[12.5px] text-[var(--muted)]">{t('sh.note')} {t('sh.limit', { max: MAX })}</p>
      {people === null ? <p className="text-[13px] text-[var(--muted)]">…</p> : people.length === 0 ? <p className="mb-3 text-[13px] text-[var(--muted)]">{t('sh.none')}</p> : (
        <ul className="mb-3 grid gap-1.5" data-testid="report-people">
          {people.map((c) => (
            <li key={c.userId ?? c.invitationId} className="flex flex-wrap items-center gap-2 rounded-xl border border-[var(--border)] px-3 py-2 text-[13px]">
              <span className="min-w-0 flex-1 truncate">{c.email}{c.kind === 'invitation' && <span className="ml-1.5 rounded-full bg-amber-500/15 px-1.5 py-0.5 text-[11px] font-medium text-amber-800">{t('sh.pending')}</span>}</span>
              {c.kind === 'member' ? (
                <select className="dac-input h-8 w-auto text-[12.5px]" value={c.role} aria-label={`${t('sh.role')}: ${c.email}`} disabled={busy}
                  onChange={(e) => void act(async () => { await reportApi.setRole(report.id, c.userId!, e.target.value as 'viewer' | 'editor'); await reload(); })}>
                  <option value="viewer">{t('role.viewer')}</option>
                  <option value="editor">{t('role.editor')}</option>
                </select>
              ) : (
                <>
                  <span className="text-[12px] text-[var(--muted)]">{t(`role.${c.role}`)}</span>
                  <button className="dac-btn h-8 text-[12px]" title={t('sh.copyHint')} disabled={busy} onClick={() => void renew(c)} data-testid="report-copy-link"><Copy size={13} /> {t('sh.copy')}</button>
                </>
              )}
              <button className="dac-icon-btn hover:!text-rose-600" disabled={busy} aria-label={`${c.kind === 'member' ? t('sh.remove') : t('sh.revoke')}: ${c.email}`} title={c.kind === 'member' ? t('sh.remove') : t('sh.revoke')}
                onClick={() => void act(async () => {
                  if (c.kind === 'member') await reportApi.removeMember(report.id, c.userId!); else await reportApi.revokeInvitation(report.id, c.invitationId!);
                  await reload();
                })}><Trash2 size={14} /></button>
            </li>
          ))}
        </ul>
      )}

      <form className="grid gap-2" onSubmit={(e) => { e.preventDefault(); if (email.trim()) void invite(); }}>
        <label className="text-[13px] font-semibold" htmlFor="rp-invite-email">{t('sh.invite')}</label>
        <div className="flex flex-wrap gap-2">
          <input id="rp-invite-email" type="email" required className="dac-input h-10 min-w-0 flex-1 basis-60 text-[14px]" placeholder={t('sh.email')} value={email} onChange={(e) => setEmail(e.target.value)} disabled={full} autoComplete="off" data-testid="report-invite-email" />
          <select className="dac-input h-10 w-auto text-[13px]" value={role} onChange={(e) => setRole(e.target.value as 'viewer' | 'editor')} aria-label={t('sh.role')} disabled={full}>
            <option value="viewer">{t('role.viewer')}</option>
            <option value="editor">{t('role.editor')}</option>
          </select>
          <button type="submit" className="dac-btn dac-btn-primary h-10" disabled={busy || full || !email.trim()} data-testid="report-invite-send"><UserPlus size={15} /> {t('sh.send')}</button>
        </div>
      </form>

      {message && (
        <div className={`mt-3 rounded-xl border p-3 text-[13px] ${message.tone === 'ok' ? 'border-emerald-300 bg-emerald-500/10' : 'border-rose-300 bg-rose-500/10'}`} role={message.tone === 'ok' ? 'status' : 'alert'} data-testid="report-share-message">
          {message.text}
          {message.link && <input className="dac-input mt-2 h-9 w-full font-mono text-[12px]" readOnly value={message.link} onFocus={(e) => e.currentTarget.select()} aria-label={t('sh.copy')} />}
        </div>
      )}
    </Modal>
  );
}
