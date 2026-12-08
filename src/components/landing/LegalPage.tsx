import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';
import { AccountNav } from '../site/AccountNav';
import { ABOUT, PRIVACY, TERMS, type LegalDoc } from '../../i18n/legal';
import type { Locale } from '../../i18n';
import { LANDING } from '../../i18n/landing';
import { localePath, localizedAlternates, ogBase, homePath } from '../../seo/site';
import { LangLinks, LegalFooterLinks, studioHref } from './LandingPage';

type Kind = 'terms' | 'privacy' | 'about';
const DOCS: Record<Kind, Record<Locale, LegalDoc>> = { terms: TERMS, privacy: PRIVACY, about: ABOUT };

export function legalMetadata(kind: Kind, locale: Locale): Metadata {
  const d = DOCS[kind][locale];
  const path = `/${kind}`;
  return {
    title: d.title,
    description: d.intro,
    alternates: localizedAlternates(locale, path),
    openGraph: { ...ogBase(locale, localePath(locale, path)), title: d.title, description: d.intro },
  };
}

export function LegalPage({ kind, locale }: { kind: Kind; locale: Locale }) {
  const d = DOCS[kind][locale];
  const c = LANDING[locale];
  const home = homePath(locale);
  return (
    <div className="lp min-h-screen bg-white text-slate-900" lang={locale}>
      <header className="border-b border-slate-200/70 bg-white" data-track-section="header">
        <nav className="mx-auto flex h-14 max-w-3xl items-center gap-4 px-4 sm:px-6">
          <Link href={home} className="flex items-center gap-1.5 text-[14px] text-slate-600 hover:text-slate-900"><ArrowLeft size={16} /> draw-as-code</Link>
          <span className="ml-auto"><LangLinks locale={locale} path={`/${kind}`} /></span>
          <AccountNav locale={locale} />
          <Link href={studioHref(locale)} className="lp-btn lp-btn-primary !h-9" data-track="primary_cta_clicked" data-track-id="nav_open_studio">{c.footer.studio}</Link>
        </nav>
      </header>
      <main className="lp-legal mx-auto max-w-3xl px-4 py-12 sm:px-6" data-testid={`legal-${kind}`}>
        <h1 className="text-[32px] font-extrabold tracking-tight sm:text-[40px]">{d.title}</h1>
        {d.updated && <p className="mt-2 text-[13.5px] text-slate-500">{d.updated}</p>}
        <p className="mt-6 text-[16px] leading-relaxed text-slate-700">{d.intro}</p>
        {d.sections.map((s) => (
          <section key={s.h} className="mt-8">
            <h2 className="text-[19px] font-semibold">{s.h}</h2>
            {s.p.map((p, i) => <p key={i} className="mt-2.5 text-[15px] leading-relaxed text-slate-700">{p}</p>)}
            {s.links?.map((l) => (
              <p key={l.href} className="mt-2.5 text-[15px]">
                <a href={l.href} target="_blank" rel="noopener" className="font-medium text-indigo-600 underline underline-offset-2 hover:text-indigo-800" data-track="outbound_link_click" data-track-id="about_creator">{l.label}</a>
              </p>
            ))}
          </section>
        ))}
      </main>
      <footer className="border-t border-slate-200" data-track-section="footer">
        <div className="mx-auto flex max-w-3xl flex-wrap items-center justify-center gap-5 px-4 py-6 text-[13.5px] text-slate-500 sm:px-6">
          <Link href={home} className="hover:text-slate-800">draw-as-code</Link>
          <LegalFooterLinks locale={locale} />
        </div>
      </footer>
    </div>
  );
}
