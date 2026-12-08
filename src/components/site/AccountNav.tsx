'use client';
import { useEffect, useState } from 'react';
import { ChevronDown, FilePlus2, FileText, FolderOpen, LayoutDashboard, LogIn, LogOut, PenTool, Users } from 'lucide-react';
import { cloudEnabled } from '../../cloud/config';
import { currentUser, siteSignIn, siteSignOut, type SiteUser } from '../../cloud/session';
import { LegalLinks } from '../cloud/common';
import { reportText, type ReportKey } from '../../i18n/reports';
import type { Locale } from '../../i18n';
import { MenuButton } from './Menu';

/** First letter of the name or email, for the round account button. */
export const initialOf = (name: string | null, email: string | null) => (name || email || '?').trim().slice(0, 1).toUpperCase();

/**
 * Account entry of the website header: the account menu for signed-in visitors (workspace,
 * projects, reports, teams, studio, sign out) and a "Sign in" link for the rest. Renders
 * nothing when accounts are not configured.
 */
export function AccountNav({ locale, signIn = true, current }: { locale: Locale; signIn?: boolean; current?: 'workspace' | 'reports' }) {
  const [user, setUser] = useState<SiteUser | null | undefined>(undefined);
  useEffect(() => { void currentUser().then(setUser); }, []);
  const t = (k: ReportKey) => reportText(locale, k);
  if (!cloudEnabled() || user === undefined) return null;
  const icon = (I: typeof FolderOpen) => <I size={15} aria-hidden="true" className="opacity-70" />;
  if (!user) {
    if (!signIn) return null;
    // Signs in right here with Google and comes back to this same page.
    return (
      <span className="hidden sm:inline-flex">
        <MenuButton
          label={t('nav.signIn')}
          testId="nav-signin"
          buttonClass="inline-flex h-9 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg px-2.5 text-[14px] font-medium text-slate-600 hover:bg-slate-100 hover:text-slate-900"
          button={<><LogIn size={16} aria-hidden="true" /><span className="hidden xl:inline">{t('nav.signIn')}</span></>}
          menuClass="lp-menu w-[280px] rounded-xl border border-slate-200 bg-white p-1.5 text-slate-700 shadow-xl shadow-slate-900/10"
          header={(
            <div className="mb-1 border-b border-slate-100 px-3 pb-2.5 pt-1.5">
              <div className="text-[13.5px] font-semibold text-slate-900">{t('nav.signIn')}</div>
              <p className="mt-1 text-[12.5px] leading-snug text-slate-500">{t('nav.signInHint')}</p>
              <p className="mt-1.5 text-[11.5px] leading-snug text-slate-500"><LegalLinks text={t('nav.signInTerms')} locale={locale} /></p>
            </div>
          )}
          items={[
            { label: t('ws.google'), icon: icon(LogIn), testId: 'nav-signin-google', onSelect: () => { void siteSignIn(location.pathname + location.search).catch(() => { location.href = '/projects'; }); } },
          ]}
        />
      </span>
    );
  }
  // One "Workspace" menu in the header (projects, reports, new report) keeps busy headers on one line.
  return (
    <span className="flex shrink-0 items-center gap-3" data-signed-in="">
    <span className="hidden xl:inline-flex" data-testid="nav-links">
      <MenuButton
        label={t('nav.workspaceMenu')}
        testId="nav-workspace-menu"
        align="right"
        buttonClass={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg px-2.5 py-1.5 text-[14px] hover:bg-slate-100 hover:text-slate-900 ${current ? 'font-semibold text-slate-900' : 'text-slate-600'}`}
        button={<><LayoutDashboard size={15} aria-hidden="true" /> {t('nav.workspaceShort')} <ChevronDown size={14} aria-hidden="true" className="opacity-60" /></>}
        menuClass="lp-menu min-w-[200px] rounded-xl border border-slate-200 bg-white p-1.5 text-slate-700 shadow-xl shadow-slate-900/10"
        items={[
          { label: t('nav.projects'), href: '/projects', icon: icon(FolderOpen), testId: 'nav-projects' },
          { label: t('nav.reports'), href: '/reports', icon: icon(FileText), testId: 'nav-reports-link' },
          { label: t('nav.newReport'), href: '/reports/new', icon: icon(FilePlus2), testId: 'nav-new-report' },
          { label: t('nav.teams'), href: '/projects#teams', icon: icon(Users) },
        ]}
      />
    </span>
    <MenuButton
      label={t('nav.account')}
      testId="nav-account"
      buttonClass="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-gradient-to-br from-indigo-500 to-violet-600 text-[14px] font-semibold text-white shadow-sm shadow-indigo-500/30 outline-offset-2"
      button={initialOf(user.name, user.email)}
      menuClass="lp-menu rounded-xl border border-slate-200 bg-white p-1.5 text-slate-700 shadow-xl shadow-slate-900/10"
      header={(
        <div className="mb-1 border-b border-slate-100 px-3 pb-2 pt-1.5">
          <div className="text-[11.5px] text-slate-500">{t('nav.signedInAs')}</div>
          <div className="max-w-[240px] truncate text-[13.5px] font-semibold text-slate-900">{user.name ?? user.email}</div>
          {user.name && <div className="max-w-[240px] truncate text-[12px] text-slate-500">{user.email}</div>}
        </div>
      )}
      items={[
        { label: t('nav.workspace'), href: '/projects', icon: icon(LayoutDashboard), testId: 'nav-workspace' },
        { label: t('nav.projects'), href: '/projects#projects', icon: icon(FolderOpen) },
        { label: t('nav.reports'), href: '/reports', icon: icon(FileText), testId: 'nav-reports' },
        { label: t('nav.newReport'), href: '/reports/new', icon: icon(FilePlus2) },
        { label: t('nav.teams'), href: '/projects#teams', icon: icon(Users) },
        { label: t('nav.studio'), href: locale === 'en' ? '/app' : `/app?lang=${locale}`, icon: icon(PenTool), separated: true },
        { label: t('nav.signOut'), icon: icon(LogOut), separated: true, testId: 'nav-signout', onSelect: () => { void siteSignOut().then(() => location.reload()); } },
      ]}
    />
    </span>
  );
}
