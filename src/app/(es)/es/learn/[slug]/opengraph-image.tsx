import { OG_SIZE, OG_TYPE, ogImage } from '../../../../../seo/og';
import { articleBySlug, categoryBySlug, learnSlugs } from '../../../../../learn';
import { LEARN_UI } from '../../../../../learn/ui';
import { shortTitle } from '../../../../../components/learn/LearnPages';

export const size = OG_SIZE;
export const contentType = OG_TYPE;
export const alt = 'Guía de draw-as-code';
export const dynamicParams = false;
export const generateStaticParams = () => learnSlugs('es').map((slug) => ({ slug }));

export default async function Image({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const u = LEARN_UI['es'];
  const a = articleBySlug('es', slug);
  if (a) return ogImage({ kicker: `${u.ogKicker} · ${categoryBySlug('es', a.category)?.name ?? ''}`, title: shortTitle(a), footer: u.ogFooter });
  const c = categoryBySlug('es', slug)!;
  return ogImage({ kicker: u.topic, title: c.name, footer: u.ogFooter });
}
