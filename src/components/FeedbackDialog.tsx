'use client';
import { useEffect, useRef, useState } from 'react';
import { create } from 'zustand';
import { Camera, Check, ImagePlus, MessageSquarePlus, X } from 'lucide-react';
import { track } from '../analytics/ga';
import { translate, type Locale, type MessageKey } from '../i18n';
import { useLocale } from '../store/locale';
import { FEEDBACK_KINDS, FEEDBACK_LIMITS, validateFeedback, type FeedbackKind } from '../feedback/validate';
import { canCaptureScreen, captureScreen, imageFileToDataUrl } from '../feedback/capture';

export const useFeedback = create<{ open: boolean; openDialog: () => void; close: () => void }>((set) => ({
  open: false,
  openDialog: () => set({ open: true }),
  close: () => set({ open: false }),
}));

function useTr(locale?: Locale) {
  const current = useLocale((s) => s.locale);
  const l = locale ?? current;
  return { l, t: (k: MessageKey) => translate(l, k) };
}

type Status = { s: 'idle' } | { s: 'sending' } | { s: 'sent' } | { s: 'error'; key: MessageKey };

/** "Send feedback" dialog: the message is emailed to the owner through /api/feedback. */
export function FeedbackDialog({ locale }: { locale?: Locale }) {
  const open = useFeedback((s) => s.open);
  const close = useFeedback((s) => s.close);
  const { l, t } = useTr(locale);
  const [kind, setKind] = useState<FeedbackKind>('idea');
  const [message, setMessage] = useState('');
  const [email, setEmail] = useState('');
  const [website, setWebsite] = useState('');
  const [status, setStatus] = useState<Status>({ s: 'idle' });
  const [image, setImage] = useState<string | null>(null);
  const [hidden, setHidden] = useState(false);
  const [canShot, setCanShot] = useState(false);
  const openedAt = useRef(0);
  const imgRef = useRef<HTMLInputElement>(null);

  useEffect(() => setCanShot(canCaptureScreen()), []);

  useEffect(() => {
    if (!open) return;
    openedAt.current = Date.now();
    setStatus({ s: 'idle' });
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') close(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, close]);

  if (!open) return null;

  const applyImage = async (get: () => Promise<string>) => {
    try {
      setImage(await get());
      if (status.s === 'error') setStatus({ s: 'idle' });
    } catch (e) {
      // Cancelling the browser's share picker is not an error worth showing.
      if ((e as Error).name !== 'NotAllowedError' && (e as Error).name !== 'AbortError') setStatus({ s: 'error', key: 'fb.err.image' });
    } finally {
      setHidden(false);
    }
  };
  const takeShot = () => applyImage(() => captureScreen(async () => {
    setHidden(true);
    await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
  }));
  const onPaste = (e: React.ClipboardEvent) => {
    const file = Array.from(e.clipboardData.files).find((f) => f.type.startsWith('image/'));
    if (file) { e.preventDefault(); void applyImage(() => imageFileToDataUrl(file)); }
  };

  const send = async (e: React.FormEvent) => {
    e.preventDefault();
    const payload = { kind, message, email, website, page: location.pathname, locale: l, source: 'web', elapsed: Date.now() - openedAt.current, ...(image ? { image } : {}) };
    const v = validateFeedback(payload);
    if (!v.ok) { setStatus({ s: 'error', key: `fb.err.${v.error === 'invalid' ? 'generic' : v.error}` as MessageKey }); return; }
    setStatus({ s: 'sending' });
    try {
      const res = await fetch('/api/feedback', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) });
      const body = (await res.json().catch(() => ({}))) as { ok?: boolean; error?: string };
      if (res.ok && body.ok) {
        setStatus({ s: 'sent' });
        setMessage('');
        setImage(null);
        track('feedback_sent', { kind, screenshot: Boolean(image) });
        return;
      }
      const known = ['message-short', 'message-long', 'email', 'image', 'rate-limited', 'not-configured'];
      setStatus({ s: 'error', key: (known.includes(body.error ?? '') ? `fb.err.${body.error}` : 'fb.err.generic') as MessageKey });
    } catch {
      setStatus({ s: 'error', key: 'fb.err.generic' });
    }
  };

  return (
    <div className="dac-modal-backdrop" style={hidden ? { visibility: 'hidden' } : undefined} onMouseDown={(e) => e.target === e.currentTarget && close()}>
      <div className="dac-modal w-[480px] max-w-[calc(100vw-16px)] max-h-[calc(100dvh-16px)] overflow-y-auto text-[var(--text)]" role="dialog" aria-modal="true" aria-labelledby="fb-title" data-testid="feedback-dialog">
        <div className="flex items-start justify-between gap-3 px-5 pb-2 pt-5">
          <div className="flex items-center gap-3">
            <div className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-gradient-to-br from-indigo-500 to-violet-500 text-white shadow-sm shadow-indigo-500/30">
              <MessageSquarePlus size={19} />
            </div>
            <div>
              <div id="fb-title" className="text-[16px] font-semibold">{t('fb.title')}</div>
              <div className="text-[12.5px] text-[var(--muted)]">{t('fb.sub')}</div>
            </div>
          </div>
          <button className="dac-icon-btn" onClick={close} aria-label={t('common.close')}><X size={16} /></button>
        </div>

        {status.s === 'sent' ? (
          <div className="flex flex-col items-center gap-3 px-5 pb-6 pt-4 text-center" data-testid="feedback-sent">
            <div className="grid h-11 w-11 place-items-center rounded-full bg-emerald-500/15 text-emerald-600"><Check size={22} /></div>
            <p className="text-[14px] font-medium">{t('fb.thanks')}</p>
            <button className="dac-btn" onClick={close}>{t('common.close')}</button>
          </div>
        ) : (
          <form onSubmit={send} className="grid gap-3 px-5 pb-5 pt-2">
            <div className="flex gap-2" role="radiogroup" aria-label={t('fb.title')}>
              {FEEDBACK_KINDS.map((k) => (
                <button key={k} type="button" role="radio" aria-checked={kind === k} onClick={() => setKind(k)} data-testid={`fb-kind-${k}`}
                  className={`dac-btn flex-1 justify-center ${kind === k ? '!border-[var(--accent)] !text-[var(--accent)]' : ''}`}>
                  {t(`fb.kind.${k}` as MessageKey)}
                </button>
              ))}
            </div>
            <label className="grid gap-1 text-[12.5px] font-medium">
              {t('fb.message')}
              <textarea className="dac-input min-h-[120px] resize-y py-2 text-[13.5px] font-normal" value={message} maxLength={FEEDBACK_LIMITS.maxMessage}
                onChange={(e) => setMessage(e.target.value)} onPaste={onPaste} placeholder={t('fb.placeholder')} data-testid="fb-message" autoFocus />
            </label>
            <div className="grid gap-2">
              <div className="flex flex-wrap items-center gap-2">
                {canShot && <button type="button" className="dac-btn" onClick={() => { void takeShot(); }} data-testid="fb-shot"><Camera size={14} /> {t('fb.shot')}</button>}
                <button type="button" className="dac-btn" onClick={() => imgRef.current?.click()} data-testid="fb-attach"><ImagePlus size={14} /> {t('fb.attach')}</button>
                <span className="text-[11.5px] text-[var(--muted)]">{t('fb.pasteHint')}</span>
                <input ref={imgRef} type="file" accept="image/png,image/jpeg,image/webp,image/gif" hidden data-testid="fb-image-input"
                  onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) void applyImage(() => imageFileToDataUrl(f)); }} />
              </div>
              {image && (
                <div className="relative w-fit" data-testid="fb-preview">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={image} alt={t('fb.shotAlt')} className="h-[110px] w-auto min-w-[110px] max-w-full rounded-lg border border-[var(--border)] bg-[var(--hover)] object-contain" />
                  <button type="button" className="dac-icon-btn absolute -right-2 -top-2 !h-6 !w-6 rounded-full border border-[var(--border)] bg-[var(--panel)] shadow" onClick={() => setImage(null)} aria-label={t('fb.removeShot')} title={t('fb.removeShot')} data-testid="fb-remove-shot"><X size={14} /></button>
                </div>
              )}
            </div>
            <label className="grid gap-1 text-[12.5px] font-medium">
              {t('fb.email')}
              <input className="dac-input text-[13.5px] font-normal" type="email" value={email} maxLength={FEEDBACK_LIMITS.maxEmail}
                onChange={(e) => setEmail(e.target.value)} autoComplete="email" data-testid="fb-email" />
            </label>
            {/* Honeypot: hidden from people and screen readers; bots fill it in. */}
            <input type="text" name="website" value={website} onChange={(e) => setWebsite(e.target.value)} tabIndex={-1} autoComplete="off" aria-hidden="true"
              style={{ position: 'absolute', left: '-10000px', width: 1, height: 1, opacity: 0 }} />
            {status.s === 'error' && <p className="text-[12.5px] text-rose-600" role="alert" data-testid="fb-error">{t(status.key)}</p>}
            <div className="flex items-center justify-between gap-3">
              <span className="text-[11.5px] text-[var(--muted)]">{t('fb.privacy')}</span>
              <button type="submit" className="dac-btn dac-btn-primary shrink-0" disabled={status.s === 'sending'} data-testid="fb-send">
                {status.s === 'sending' ? t('fb.sending') : t('fb.send')}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}

/** Footer link for the landing and template pages. */
export function FeedbackFooterLink({ locale }: { locale: Locale }) {
  const openDialog = useFeedback((s) => s.openDialog);
  return (
    <>
      <button type="button" onClick={openDialog} className="inline-flex items-center gap-1 hover:text-slate-800" data-testid="lp-feedback">
        <MessageSquarePlus size={13} /> {translate(locale, 'fb.button')}
      </button>
      <FeedbackDialog locale={locale} />
    </>
  );
}
