import { DiagramsHubPage, diagramsHubMetadata } from '../../../../components/landing/DiagramTypePages';

export const metadata = diagramsHubMetadata('es');
export const dynamic = 'force-static';

export default function Page() {
  return <DiagramsHubPage locale="es" />;
}
