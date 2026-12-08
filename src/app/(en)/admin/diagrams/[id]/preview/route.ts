import { requireAdmin } from '@/server/admin';
import { supabaseService } from '@/server/supabase';
import { sanitizeDiagram } from '@/cloud/sanitize';
import { renderToSvg } from '@/render/svg';

export const dynamic = 'force-dynamic';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * A diagram as an SVG image, for the admin dashboard's preview (removed diagrams included).
 * Admin only; anyone else gets a 404. The page shows it in an <img>, where scripts never run,
 * and the headers forbid running anything even if the file is opened directly.
 */
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const notFound = () => new Response('Not found', { status: 404, headers: { 'Cache-Control': 'no-store' } });
  const { id } = await params;
  if (!UUID.test(id) || !(await requireAdmin())) return notFound();
  const sb = supabaseService();
  if (!sb) return notFound();
  const { data: rows, error } = await sb.rpc('admin_diagram_content', { p_id: id });
  const data = (rows as { id: string; content: unknown }[] | null)?.[0];
  if (error) console.error('admin preview: could not read the diagram', error.code);
  if (error || !data) return notFound();
  let svg: string;
  try {
    svg = renderToSvg(sanitizeDiagram(data.content, data.id), { padding: 24, idPrefix: `a-${id.slice(0, 8)}` }).svg;
  } catch {
    return new Response('This diagram could not be drawn.', { status: 422, headers: { 'Cache-Control': 'no-store' } });
  }
  return new Response(svg, {
    headers: {
      'Content-Type': 'image/svg+xml; charset=utf-8',
      'Cache-Control': 'private, no-store',
      'Content-Security-Policy': "default-src 'none'; style-src 'unsafe-inline'; img-src data:; font-src data:",
      'X-Content-Type-Options': 'nosniff',
      'X-Robots-Tag': 'noindex',
    },
  });
}
