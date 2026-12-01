'use client';
import { useEffect } from 'react';
import { FilePlus2, Home, MessageSquarePlus, RotateCcw } from 'lucide-react';
import type { Locale } from '../../i18n';
import { FeedbackDialog, useFeedback } from '../FeedbackDialog';
import { ErrorShell } from './ErrorShell';
import { ERROR_COPY, homeHref, studioPath } from './copy';

/**
 * Body of the route error boundaries (error.tsx files). Logs the error, offers "Try again"
 * (re-renders the segment), a way home, and a prefilled feedback message so the owner hears
 * about it. In the studio it also offers a blank diagram, in case a saved one is the cause.
 */
export function RouteErrorView({ error, reset, locale, studio = false }: {
  error: Error & { digest?: string };
  reset: () => void;
  locale: Locale;
  studio?: boolean;
}) {
  const c = ERROR_COPY[locale];
  useEffect(() => { console.error(error); }, [error]);
  const report = () => {
    const where = typeof location === 'undefined' ? '' : location.pathname;
    const details = [c.reportMessage.replace('{page}', where || '/'), error.digest ? `${c.code}: ${error.digest}` : '', error.message ? `(${error.message.slice(0, 300)})` : '']
      .filter(Boolean).join('\n');
    useFeedback.getState().openDialog({ kind: 'bug', message: `${details}\n\n` });
  };
  return (
    <ErrorShell
      code=":("
      title={studio ? c.studioErrorTitle : c.errorTitle}
      body={studio ? c.studioErrorBody : c.errorBody}
      home={homeHref(locale)}
      footer={
        <>
          {error.digest && <p className="text-[12px] text-slate-400" data-testid="error-digest">{c.code}: <code>{error.digest}</code></p>}
          <FeedbackDialog locale={locale} />
        </>
      }
    >
      <button type="button" onClick={reset} className="lp-btn lp-btn-primary lp-btn-lg" data-testid="error-retry"><RotateCcw size={17} /> {c.retry}</button>
      {studio
        ? <a href={studioPath(locale, 'new=1')} className="lp-btn lp-btn-ghost lp-btn-lg" data-testid="error-blank"><FilePlus2 size={17} /> {c.blank}</a>
        : <a href={homeHref(locale)} className="lp-btn lp-btn-ghost lp-btn-lg" data-testid="error-home"><Home size={17} /> {c.home}</a>}
      <button type="button" onClick={report} className="lp-btn lp-btn-ghost lp-btn-lg" data-testid="error-report"><MessageSquarePlus size={17} /> {c.report}</button>
    </ErrorShell>
  );
}
