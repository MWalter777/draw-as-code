import { TEMPLATES } from '../../../../library/templates';
import { templateSeoTitle } from '../../../../seo/templates';
import { OG_SIZE, OG_TYPE, ogImage } from '../../../../seo/og';

export const size = OG_SIZE;
export const contentType = OG_TYPE;
export const alt = 'draw-as-code template';
export const dynamicParams = false;
export const generateStaticParams = () => TEMPLATES.map((t) => ({ id: t.id }));

export default async function Image({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const t = TEMPLATES.find((x) => x.id === id)!;
  return ogImage({ kicker: `${t.category} · animated template`, title: templateSeoTitle(t), footer: 'Open it, press Play, edit it free · drawascode.com' });
}
