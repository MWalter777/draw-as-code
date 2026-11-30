import { OG_SIZE, OG_TYPE, ogImage } from '../../../seo/og';

export const size = OG_SIZE;
export const contentType = OG_TYPE;
export const alt = 'draw-as-code: diagramas de arquitectura animados';

export default function Image() {
  return ogImage({ kicker: 'Diagramas de arquitectura que se mueven', title: 'Dibuja tu sistema. Mira fluir los datos.', footer: 'Gratis, en tu navegador · drawascode.com' });
}
