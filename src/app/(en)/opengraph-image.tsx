import { OG_SIZE, OG_TYPE, ogImage } from '../../seo/og';

export const size = OG_SIZE;
export const contentType = OG_TYPE;
export const alt = 'draw-as-code: animated architecture diagrams';

export default function Image() {
  return ogImage({ kicker: 'Architecture diagrams that move', title: 'Draw your system. Watch the data flow.', footer: 'Free, in your browser · drawascode.com' });
}
