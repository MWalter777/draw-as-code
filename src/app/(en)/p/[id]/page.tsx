import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Globe2 } from 'lucide-react';
import { cloudEnabled } from '@/cloud/config';
import { supabaseAnon } from '@/server/supabase';
import { renderToSvg } from '@/render/svg';
import { Logo } from '@/components/landing/LandingPage';
import { cloudText } from '@/i18n/cloud';
import { sanitizeDiagram } from '@/cloud/sanitize';

export const dynamic = 'force-dynamic';

// User content: not for search engines, and not cached between visitors.
export const metadata: Metadata = { title: 'Public project', robots: { index: false, follow: false } };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Read-only page for a public project. Uses the anonymous client, so Row Level Security
 * returns nothing for private projects (they look like missing pages, revealing nothing).
 */
export default async function PublicProjectPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!cloudEnabled() || !UUID.test(id)) notFound();
  const sb = supabaseAnon();
  const { data: project } = await sb.from('projects').select('id, name, visibility, updated_at').eq('id', id).eq('visibility', 'public').maybeSingle();
  if (!project) notFound();
  const { data: rows } = await sb.from('diagrams').select('id, name, content, updated_at').eq('project_id', id).order('updated_at', { ascending: false });
  const diagrams = (rows ?? []) as { id: string; name: string; content: unknown; updated_at: string }[];
  const t = (k: Parameters<typeof cloudText>[1], v?: Record<string, string | number>) => cloudText('en', k, v);
  const fmt = new Intl.DateTimeFormat('en', { dateStyle: 'medium' });

  return (
    <div className="lp min-h-screen bg-white text-slate-900">
      <header className="border-b border-slate-200">
        <nav className="mx-auto flex h-16 max-w-6xl items-center gap-4 px-4 sm:px-6">
          <Link href="/home" aria-label="draw-as-code"><Logo /></Link>
          <Link href="/app" className="lp-btn lp-btn-primary ml-auto">Open the studio</Link>
        </nav>
      </header>
      <main className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
        <p className="mb-2 flex items-center gap-1.5 text-[13px] font-semibold uppercase tracking-wider text-sky-700"><Globe2 size={14} /> {t('pp.kicker')}</p>
        <h1 className="mb-2 text-3xl font-bold tracking-tight">{project.name}</h1>
        <p className="mb-8 text-[14px] text-slate-600">{t('pp.count', { n: diagrams.length })} · {t('pp.readonly')}</p>
        {diagrams.length === 0 && <p className="text-slate-600">{t('pp.empty')}</p>}
        <div className="grid gap-8">
          {diagrams.map((d) => {
            let svg = '';
            try { svg = renderToSvg(sanitizeDiagram(d.content, d.id), { padding: 24, idPrefix: `p-${d.id.slice(0, 8)}` }).svg; } catch { /* unreadable content: show the name only */ }
            return (
              <section key={d.id} className="overflow-hidden rounded-2xl border border-slate-200" data-testid="public-diagram">
                <div className="flex flex-wrap items-center gap-3 border-b border-slate-200 px-4 py-3">
                  <h2 className="min-w-0 flex-1 truncate text-[16px] font-semibold">{d.name}</h2>
                  <span className="text-[12.5px] text-slate-500">{t('pp.updated', { date: fmt.format(new Date(d.updated_at)) })}</span>
                  <Link href={`/app?d=${d.id}`} className="lp-btn" rel="nofollow">{t('pp.copy')}</Link>
                </div>
                {svg && <div className="max-h-[70vh] overflow-auto bg-slate-50 p-2 [&>svg]:h-auto [&>svg]:max-w-full" role="img" aria-label={d.name} dangerouslySetInnerHTML={{ __html: svg }} />}
              </section>
            );
          })}
        </div>
      </main>
    </div>
  );
}
