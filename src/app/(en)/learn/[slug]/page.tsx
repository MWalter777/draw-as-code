import { notFound } from 'next/navigation';
import { ArticlePage, TopicPage, learnPageKind, learnPageMetadata, learnSlugs } from '../../../../components/learn/LearnPages';
import { articleBySlug, categoryBySlug } from '../../../../learn';

export const dynamicParams = false;
export const dynamic = 'force-static';

export function generateStaticParams() {
  return learnSlugs().map((slug) => ({ slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  return learnPageKind(slug) ? learnPageMetadata(slug) : {};
}

export default async function Page({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const a = articleBySlug(slug);
  if (a) return <ArticlePage a={a} />;
  const c = categoryBySlug(slug);
  if (c) return <TopicPage c={c} />;
  notFound();
}
