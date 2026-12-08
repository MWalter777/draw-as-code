import { OG_SIZE, OG_TYPE, ogImage } from '../../../../seo/og';

export const size = OG_SIZE;
export const contentType = OG_TYPE;
export const alt = 'Aprende arquitectura de software con diagramas animados';

export default function Image() {
  return ogImage({ kicker: 'Aprender', title: 'Cómo funcionan los sistemas de software, en diagramas animados', footer: 'Kafka · microservicios · eventos · drawascode.com/es/learn' });
}
