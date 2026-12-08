import { notFound } from 'next/navigation';
import { ArticlePage, TopicPage, learnPageKind, learnPageMetadata, learnSlugs } from '../../../../../components/learn/LearnPages';
import { articleBySlug, categoryBySlug } from '../../../../../learn';

export const dynamicParams = false;
export const dynamic = 'force-static';

export function generateStaticParams() {
  return learnSlugs('es').map((slug) => ({ slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  return learnPageKind('es', slug) ? learnPageMetadata('es', slug) : {};
}

export default async function Page({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const a = articleBySlug('es', slug);
  if (a) return <ArticlePage l="es" a={a} />;
  const c = categoryBySlug('es', slug);
  if (c) return <TopicPage l="es" c={c} />;
  notFound();
}
