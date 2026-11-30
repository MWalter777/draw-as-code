import { TemplatesIndex, templatesIndexMetadata } from '../../../components/landing/TemplatePages';

export const metadata = templatesIndexMetadata;
export const dynamic = 'force-static';

export default function Page() {
  return <TemplatesIndex />;
}
