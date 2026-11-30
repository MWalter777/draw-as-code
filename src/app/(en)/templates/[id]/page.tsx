import { notFound } from 'next/navigation';
import { TEMPLATES } from '../../../../library/templates';
import { TemplateDetail, templateMetadata } from '../../../../components/landing/TemplatePages';

export const dynamicParams = false;
export const generateStaticParams = () => TEMPLATES.map((t) => ({ id: t.id }));

const find = (id: string) => TEMPLATES.find((t) => t.id === id);

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }) {
  const t = find((await params).id);
  return t ? templateMetadata(t) : {};
}

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const t = find((await params).id);
  if (!t) notFound();
  return <TemplateDetail t={t} />;
}
