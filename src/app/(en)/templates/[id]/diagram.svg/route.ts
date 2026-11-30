import { TEMPLATES } from '../../../../../library/templates';
import { templateSvg } from '../../../../../components/landing/TemplatePages';

// One static SVG per template: previews on /templates and the figure on each template page.
export const dynamicParams = false;
export const generateStaticParams = () => TEMPLATES.map((t) => ({ id: t.id }));

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!TEMPLATES.some((t) => t.id === id)) return new Response('Not found', { status: 404 });
  const { svg } = await templateSvg(id);
  return new Response(svg, { headers: { 'Content-Type': 'image/svg+xml; charset=utf-8', 'Cache-Control': 'public, max-age=86400' } });
}
