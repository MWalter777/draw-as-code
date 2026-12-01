import { DiagramAsCodePage, diagramAsCodeMetadata } from '../../../components/landing/DiagramAsCodePage';

export const metadata = diagramAsCodeMetadata('en');
export const dynamic = 'force-static';

export default function Page() {
  return <DiagramAsCodePage locale="en" />;
}
