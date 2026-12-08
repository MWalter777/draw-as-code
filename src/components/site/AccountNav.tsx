'use client';
import { useEffect, useState } from 'react';
import { FilePlus2, FileText, FolderOpen, LayoutDashboard, LogIn, LogOut, PenTool, Users } from 'lucide-react';
import { cloudEnabled } from '../../cloud/config';
import { currentUser, siteSignOut, type SiteUser } from '../../cloud/session';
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
  if (!user) {
    if (!signIn) return null;
    return (
      <a href="/projects" className="hidden items-center gap-1.5 text-[14px] font-medium text-slate-600 hover:text-slate-900 sm:inline-flex" data-testid="nav-signin">
        <LogIn size={15} aria-hidden="true" /> {t('nav.signIn')}
      </a>
    );
  }
  const icon = (I: typeof FolderOpen) => <I size={15} aria-hidden="true" className="opacity-70" />;
  const link = 'inline-flex items-center gap-1.5 whitespace-nowrap text-[14px] text-slate-600 hover:text-slate-900 aria-[current=page]:font-semibold aria-[current=page]:text-slate-900';
  return (
    <span className="flex items-center gap-4">
    <span className="hidden items-center gap-4 lg:flex" data-testid="nav-links">
      <a href="/projects" className={link} aria-current={current === 'workspace' ? 'page' : undefined} data-testid="nav-projects"><FolderOpen size={15} aria-hidden="true" /> {t('nav.projects')}</a>
      <a href="/reports" className={link} aria-current={current === 'reports' ? 'page' : undefined} data-testid="nav-reports-link"><FileText size={15} aria-hidden="true" /> {t('nav.reports')}</a>
      <a href="/reports/new" className={link} data-testid="nav-new-report"><FilePlus2 size={15} aria-hidden="true" /> {t('nav.newReport')}</a>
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
