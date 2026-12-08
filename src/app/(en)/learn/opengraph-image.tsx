import { OG_SIZE, OG_TYPE, ogImage } from '../../../seo/og';

export const size = OG_SIZE;
export const contentType = OG_TYPE;
export const alt = 'Learn software architecture with animated diagrams';

export default function Image() {
  return ogImage({ kicker: 'Learn', title: 'How software systems work, in animated diagrams', footer: 'Kafka · microservices · event-driven · drawascode.com/learn' });
}
