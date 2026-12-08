import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import { Logo, LegalFooterLinks, studioHref } from '../landing/LandingPage';
import { SupportFooterLink } from '../SupportDialog';
import { FeedbackFooterLink } from '../FeedbackDialog';
import { AccountNav } from './AccountNav';

/**
 * Header and footer of the signed-in website pages (workspace, reports), matching the public
 * pages (home, templates, learn). These pages follow the visitor's saved language, so their
 * own texts are translated on the client; the navigation stays as on the English pages.
 */
export function SiteHeader({ current }: { current?: 'workspace' | 'reports' }) {
  return (
    <header className="sticky top-0 z-30 border-b border-slate-200/70 bg-white/85 backdrop-blur-md print:hidden" data-track-section="header">
      <nav className="mx-auto flex h-16 max-w-6xl items-center gap-4 px-4 sm:gap-6 sm:px-6" aria-label="Main">
        <Link href="/home" aria-label="draw-as-code home"><Logo /></Link>
        <Link href="/templates" className="hidden text-[14px] text-slate-600 hover:text-slate-900 md:inline">Templates</Link>
        <Link href="/learn" className="hidden text-[14px] text-slate-600 hover:text-slate-900 md:inline">Learn</Link>
        <span className="ml-auto flex items-center gap-3">
          <AccountNav locale="en" current={current} />
          <Link href={studioHref('en')} className="lp-btn lp-btn-primary" data-track="primary_cta_clicked" data-track-id="nav_open_studio"><span className="hidden sm:inline">Open the studio</span><span className="sm:hidden">Studio</span> <ArrowRight size={16} /></Link>
        </span>
      </nav>
    </header>
  );
}

export function SiteFooter() {
  return (
    <footer className="border-t border-slate-200 print:hidden" data-track-section="footer">
      <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-4 px-4 py-8 text-[13.5px] text-slate-500 sm:flex-row sm:px-6">
        <Logo />
        <div className="flex flex-wrap justify-center gap-5">
          <Link href="/home" className="hover:text-slate-800">Home</Link>
          <Link href="/templates" className="hover:text-slate-800">Templates</Link>
          <Link href="/learn" className="hover:text-slate-800">Learn</Link>
          <Link href="/projects" className="hover:text-slate-800">Workspace</Link>
          <Link href="/reports" className="hover:text-slate-800">Reports</Link>
          <Link href={studioHref('en')} className="hover:text-slate-800">Studio</Link>
          <LegalFooterLinks locale="en" />
          <SupportFooterLink locale="en" />
          <FeedbackFooterLink locale="en" />
        </div>
      </div>
    </footer>
  );
}

export function SitePage({ children, current }: { children: React.ReactNode; current?: 'workspace' | 'reports' }) {
  return (
    <div className="lp flex min-h-screen flex-col bg-white text-slate-900">
      <SiteHeader current={current} />
      <div className="flex-1">{children}</div>
      <SiteFooter />
    </div>
  );
}
