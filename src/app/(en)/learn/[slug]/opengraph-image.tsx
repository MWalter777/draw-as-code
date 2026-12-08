import { OG_SIZE, OG_TYPE, ogImage } from '../../../../seo/og';
import { articleBySlug, categoryBySlug, learnSlugs } from '../../../../learn';


export const size = OG_SIZE;
export const contentType = OG_TYPE;
export const alt = 'draw-as-code learning guide';
export const dynamicParams = false;
export const generateStaticParams = () => learnSlugs().map((slug) => ({ slug }));

export default async function Image({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const a = articleBySlug(slug);
  if (a) return ogImage({ kicker: `Guide · ${categoryBySlug(a.category)?.name ?? ''}`, title: a.seoTitle.replace(/, with diagrams$/, ''), footer: 'Animated diagrams you can edit · drawascode.com/learn' });
  const c = categoryBySlug(slug)!;
  return ogImage({ kicker: 'Topic', title: c.name, footer: 'Guides with animated diagrams · drawascode.com/learn' });
}
