import { notFound } from 'next/navigation';
import { DiagramTypePage, diagramTypeMetadata, typeBySlug } from '../../../../../components/landing/DiagramTypePages';
import { DIAGRAM_TYPES } from '../../../../../i18n/diagramTypes';

export const dynamicParams = false;
export const dynamic = 'force-static';

export function generateStaticParams() {
  return DIAGRAM_TYPES.map((t) => ({ type: t.slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ type: string }> }) {
  const { type } = await params;
  return typeBySlug(type) ? diagramTypeMetadata('es', type) : {};
}

export default async function Page({ params }: { params: Promise<{ type: string }> }) {
  const { type } = await params;
  if (!typeBySlug(type)) notFound();
  return <DiagramTypePage locale="es" slug={type} />;
}
