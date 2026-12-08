import { notFound } from 'next/navigation';
import { ArticlePage, TopicPage, learnPageKind, learnPageMetadata, learnSlugs } from '../../../../components/learn/LearnPages';
import { articleBySlug, categoryBySlug } from '../../../../learn';

export const dynamicParams = false;
export const dynamic = 'force-static';

export function generateStaticParams() {
  return learnSlugs('en').map((slug) => ({ slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  return learnPageKind('en', slug) ? learnPageMetadata('en', slug) : {};
}

export default async function Page({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const a = articleBySlug('en', slug);
  if (a) return <ArticlePage l="en" a={a} />;
  const c = categoryBySlug('en', slug);
  if (c) return <TopicPage l="en" c={c} />;
  notFound();
}
