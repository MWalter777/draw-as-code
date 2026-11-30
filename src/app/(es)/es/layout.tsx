import { RootDocument, rootMetadata, rootViewport } from '../../root';

export const metadata = rootMetadata;
export const viewport = rootViewport;

export default function SpanishRootLayout({ children }: { children: React.ReactNode }) {
  return <RootDocument lang="es">{children}</RootDocument>;
}
