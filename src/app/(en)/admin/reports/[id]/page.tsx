import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { requireAdmin } from '@/server/admin';
import { supabaseService } from '@/server/supabase';
import { sanitizeReportContent } from '@/modules/reports/content';
import { ReportDiagram, RichText } from '@/components/reports/ReportBody';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Admin · report', robots: { index: false, follow: false } };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** A report as its readers see it, removed ones included, for reviewing reported content. Admin only (404 otherwise). */
export default async function AdminReport({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!UUID.test(id) || !(await requireAdmin())) notFound();
  const sb = supabaseService();
  if (!sb) notFound();
  const { data, error } = await sb.rpc('admin_report_content', { p_id: id });
  const row = (data as { title: string; content: unknown }[] | null)?.[0];
  if (error) console.error('admin report: could not read it', error.code);
  if (error || !row) notFound();
  const c = sanitizeReportContent(row.content);
  return (
    <main className="min-h-screen bg-slate-50 px-4 py-10 text-slate-900">
      <article className="mx-auto max-w-3xl rounded-2xl border border-slate-200 bg-white px-6 py-10 sm:px-12">
        <p className="mb-4 text-[12px] font-semibold uppercase tracking-wider text-amber-700">Admin view · read only</p>
        <h1 className="text-[32px] font-extrabold tracking-tight">{row.title}</h1>
        {c.subtitle && <p className="mt-2 text-[17px] text-slate-600">{c.subtitle}</p>}
        {c.sections.map((s) => (
          <section key={s.id} className="mt-10">
            {s.heading && <h2 className="text-[23px] font-bold">{s.heading}</h2>}
            {s.description && <p className="mt-1 italic text-slate-500">{s.description}</p>}
            {s.body.trim() && <div className="mt-3"><RichText text={s.body} /></div>}
            {s.diagram && <ReportDiagram diagram={s.diagram} sectionId={s.id} />}
          </section>
        ))}
        {c.footer.trim() && <footer className="mt-14 border-t border-slate-200 pt-4 text-[13.5px] text-slate-500"><RichText text={c.footer} /></footer>}
      </article>
    </main>
  );
}
