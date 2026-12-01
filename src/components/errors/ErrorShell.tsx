import { LogoMark } from '../LogoMark';

/**
 * Frame for the 404 and error pages: logo, a large code, a title, a short explanation and
 * actions. No hooks, so both server pages (404) and client error boundaries can use it.
 */
export function ErrorShell({ code, title, body, home, children, footer }: {
  code: string;
  title: string;
  body: string;
  home: string;
  children?: React.ReactNode;
  footer?: React.ReactNode;
}) {
  return (
    <div className="lp-root flex min-h-[100dvh] flex-col bg-white text-slate-900" data-testid="error-page">
      <header className="border-b border-slate-200/70">
        <div className="mx-auto flex h-16 max-w-6xl items-center px-4 sm:px-6">
          {/* A plain link: after an error, a full page load is the safest way out. */}
          <a href={home} className="flex items-center gap-2" aria-label="draw-as-code">
            <span className="grid h-8 w-8 place-items-center rounded-xl bg-gradient-to-br from-indigo-500 to-violet-500 shadow-md shadow-indigo-500/30">
              <LogoMark size={26} />
            </span>
            <span className="text-[16px] font-bold tracking-tight">draw<span className="text-indigo-500">-as-</span>code</span>
          </a>
        </div>
      </header>
      <main className="flex flex-1 items-center justify-center px-4 py-16 sm:px-6">
        <div className="max-w-2xl text-center">
          <p className="lp-gradient-text text-[72px] font-extrabold leading-none tracking-tight sm:text-[96px]" aria-hidden>{code}</p>
          <h1 className="mt-4 text-[26px] font-bold leading-tight sm:text-[32px]" data-testid="error-title">{title}</h1>
          <p className="mx-auto mt-3 max-w-md text-[16px] leading-relaxed text-slate-600">{body}</p>
          <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row sm:flex-wrap">{children}</div>
          {footer && <div className="mt-10">{footer}</div>}
        </div>
      </main>
    </div>
  );
}
