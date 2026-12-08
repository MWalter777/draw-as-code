import { ArrowRight, Home, LayoutTemplate } from 'lucide-react';
import type { Locale } from '../../i18n';
import { templateText } from '../../i18n';
import { TEMPLATES } from '../../library/templates';
import { ErrorShell } from './ErrorShell';
import { ERROR_COPY, homeHref, studioPath } from './copy';

const POPULAR = ['microservices', 'oauth', 'saga', 'bubble-sort'];

/** The 404 page: ways back in, plus a few popular templates so the visit is not wasted. */
export function NotFoundView({ locale, offerSpanish = false }: { locale: Locale; offerSpanish?: boolean }) {
  const c = ERROR_COPY[locale];
  const popular = POPULAR.map((id) => TEMPLATES.find((t) => t.id === id)).filter((t) => t !== undefined);
  return (
    <ErrorShell
      code="404"
      title={c.notFoundTitle}
      body={c.notFoundBody}
      home={homeHref(locale)}
      footer={popular.length > 0 && (
        <nav aria-label={c.popular}>
          <p className="text-[12px] font-semibold uppercase tracking-wider text-slate-400">{c.popular}</p>
          <ul className="mt-3 flex flex-wrap justify-center gap-2">
            {popular.map((t) => (
              <li key={t.id}>
                <a href={locale === 'en' ? `/templates/${t.id}` : studioPath(locale, `template=${t.id}`)} className="inline-block rounded-full border border-slate-200 px-3 py-1.5 text-[13px] text-slate-700 hover:border-indigo-300 hover:text-indigo-600">
                  {templateText(t, locale).name}
                </a>
              </li>
            ))}
          </ul>
          {offerSpanish && <p className="mt-6 text-[13px] text-slate-500" lang="es">¿Buscabas la versión en español? <a href="/es/home" className="font-medium text-indigo-600 hover:underline" data-testid="nf-es">Ir al inicio</a></p>}
        </nav>
      )}
    >
      <a href={studioPath(locale)} className="lp-btn lp-btn-primary lp-btn-lg" data-testid="nf-studio">{c.studio} <ArrowRight size={18} /></a>
      <a href={homeHref(locale)} className="lp-btn lp-btn-ghost lp-btn-lg" data-testid="nf-home"><Home size={17} /> {c.home}</a>
      {locale === 'en' && <a href="/templates" className="lp-btn lp-btn-ghost lp-btn-lg"><LayoutTemplate size={17} /> {c.templates}</a>}
    </ErrorShell>
  );
}
