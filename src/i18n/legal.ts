import type { Locale } from './index';

/**
 * Terms of use and privacy policy, shared by the website and the mobile app.
 * Plain data (no markup) so both platforms can render it. Review with a lawyer
 * before publishing commercially and fill in the operator's details.
 */
export interface LegalSection { h: string; p: string[] }
export interface LegalDoc { title: string; updated: string; intro: string; sections: LegalSection[] }

export const LEGAL_VERSION = '2026-11-30.2';

export const TERMS: Record<Locale, LegalDoc> = {
  en: {
    title: 'Terms of use',
    updated: 'Last updated: 27 November 2026',
    intro: 'These terms govern your use of draw-as-code, including the website, the web studio and the mobile app (together, the "Service"). By using the Service you agree to them. If you do not agree, do not use the Service.',
    sections: [
      { h: '1. What the Service is', p: ['draw-as-code is a tool to draw technical and architecture diagrams, describe them as text and animate how data moves through them. It is provided free of charge.'] },
      { h: '2. Your content', p: [
        'You keep all rights to the diagrams, text and comments you create ("Your content"). We do not claim ownership of it.',
        'Your content is stored on your own device (in your browser or in the app). You are responsible for keeping copies of anything important: clearing your browser data or uninstalling the app deletes it.',
        'You must have the right to use anything you put in a diagram, and you must not use the Service to store or share content that is illegal, infringes the rights of others, or contains malware.',
      ] },
      { h: '3. Optional features that use third parties', p: [
        'AI features: when you choose "Ask AI" or AI repository analysis, the text of your request and of your current diagram is sent, through the Service\'s server, to the AI provider you select (for example Anthropic or an OpenAI-compatible service), using the API key you provide or one configured by the operator. Your use of that provider is also subject to its own terms and policies.',
        'GitHub import: when you import a repository, the Service downloads public files from GitHub on your behalf. Only use repositories you are allowed to access.',
        'Share links: a share link contains your whole diagram, compressed, inside the link itself. Anyone who has the link can open the diagram. Do not put secrets or personal data in diagrams you share.',
      ] },
      { h: '4. Acceptable use', p: ['Do not misuse the Service: do not try to break, overload or reverse-engineer its server routes, bypass limits, use it to attack other systems, or use it in a way that breaks the law.'] },
      { h: '5. Templates and examples', p: ['The templates, element descriptions and examples are educational simplifications. They are not professional advice and may not fit your system. Check designs, especially security and cryptography designs, with a qualified professional before relying on them.'] },
      { h: '6. Open source and third-party software', p: ['The Service is built with open-source software whose licences continue to apply. Names of products and services shown in templates (such as AWS, Kafka or Redis) belong to their owners and are used only to describe them.'] },
      { h: '7. No warranty', p: ['The Service is provided "as is" and "as available", without warranties of any kind, express or implied, including fitness for a particular purpose, accuracy and availability. We do not guarantee that the Service will be uninterrupted, error-free, or that your content will never be lost.'] },
      { h: '8. Limitation of liability', p: ['To the maximum extent permitted by law, the operator of the Service will not be liable for any indirect, incidental, special or consequential damages, or for loss of data, profits or business, arising from your use of the Service. Nothing in these terms limits liability that cannot be limited by law, or your statutory rights as a consumer.'] },
      { h: '9. Changes and termination', p: ['We may change or stop the Service, or update these terms. When the terms change we will update the date above and, in the app, ask you to accept the new version. You can stop using the Service at any time and delete your diagrams from the app settings or your browser.'] },
      { h: '10. Contact', p: ['Questions about these terms can be sent to the operator of the Service through the contact details published where you obtained it.'] },
    ],
  },
  es: {
    title: 'Términos de uso',
    updated: 'Última actualización: 27 de noviembre de 2026',
    intro: 'Estos términos regulan el uso de draw-as-code, incluidos el sitio web, el estudio web y la app móvil (en conjunto, el «Servicio»). Al usar el Servicio los aceptas. Si no estás de acuerdo, no uses el Servicio.',
    sections: [
      { h: '1. Qué es el Servicio', p: ['draw-as-code es una herramienta para dibujar diagramas técnicos y de arquitectura, describirlos como texto y animar cómo se mueven los datos por ellos. Se ofrece de forma gratuita.'] },
      { h: '2. Tu contenido', p: [
        'Conservas todos los derechos sobre los diagramas, textos y comentarios que crees («Tu contenido»). No reclamamos su propiedad.',
        'Tu contenido se guarda en tu propio dispositivo (en tu navegador o en la app). Eres responsable de guardar copias de lo importante: borrar los datos del navegador o desinstalar la app lo elimina.',
        'Debes tener derecho a usar lo que incluyas en un diagrama, y no debes usar el Servicio para guardar o compartir contenido ilegal, que infrinja derechos de terceros o que contenga software malicioso.',
      ] },
      { h: '3. Funciones opcionales que usan servicios de terceros', p: [
        'Funciones de IA: cuando eliges «Pedir a la IA» o el análisis de repositorios con IA, el texto de tu petición y de tu diagrama actual se envía, a través del servidor del Servicio, al proveedor de IA que elijas (por ejemplo Anthropic o un servicio compatible con OpenAI), usando la clave de API que proporciones o una configurada por el operador. El uso de ese proveedor también está sujeto a sus propios términos y políticas.',
        'Importación desde GitHub: cuando importas un repositorio, el Servicio descarga en tu nombre archivos públicos de GitHub. Usa solo repositorios a los que tengas permiso para acceder.',
        'Enlaces para compartir: un enlace para compartir contiene tu diagrama completo, comprimido, dentro del propio enlace. Cualquiera que tenga el enlace puede abrir el diagrama. No incluyas secretos ni datos personales en los diagramas que compartas.',
      ] },
      { h: '4. Uso aceptable', p: ['No hagas un mal uso del Servicio: no intentes romper, sobrecargar o aplicar ingeniería inversa a sus rutas de servidor, saltarte límites, usarlo para atacar otros sistemas ni usarlo de forma contraria a la ley.'] },
      { h: '5. Plantillas y ejemplos', p: ['Las plantillas, las descripciones de elementos y los ejemplos son simplificaciones educativas. No constituyen asesoramiento profesional y pueden no ajustarse a tu sistema. Revisa los diseños, sobre todo los de seguridad y criptografía, con un profesional cualificado antes de confiar en ellos.'] },
      { h: '6. Software libre y de terceros', p: ['El Servicio está construido con software de código abierto cuyas licencias siguen aplicándose. Los nombres de productos y servicios que aparecen en las plantillas (como AWS, Kafka o Redis) pertenecen a sus propietarios y solo se usan para describirlos.'] },
      { h: '7. Sin garantía', p: ['El Servicio se ofrece «tal cual» y «según disponibilidad», sin garantías de ningún tipo, expresas o implícitas, incluidas la idoneidad para un fin concreto, la exactitud y la disponibilidad. No garantizamos que el Servicio funcione sin interrupciones ni errores, ni que tu contenido nunca se pierda.'] },
      { h: '8. Limitación de responsabilidad', p: ['En la máxima medida permitida por la ley, el operador del Servicio no será responsable de daños indirectos, incidentales, especiales o consecuentes, ni de la pérdida de datos, beneficios o negocio derivados del uso del Servicio. Nada en estos términos limita la responsabilidad que la ley no permita limitar ni tus derechos legales como consumidor.'] },
      { h: '9. Cambios y finalización', p: ['Podemos cambiar o dejar de ofrecer el Servicio, o actualizar estos términos. Cuando los términos cambien actualizaremos la fecha de arriba y, en la app, te pediremos que aceptes la nueva versión. Puedes dejar de usar el Servicio cuando quieras y borrar tus diagramas desde los ajustes de la app o desde tu navegador.'] },
      { h: '10. Contacto', p: ['Las preguntas sobre estos términos pueden enviarse al operador del Servicio a través de los datos de contacto publicados donde lo obtuviste.'] },
    ],
  },
};

export const PRIVACY: Record<Locale, LegalDoc> = {
  en: {
    title: 'Privacy policy',
    updated: 'Last updated: 7 December 2026',
    intro: 'draw-as-code is designed to work without collecting personal data. This policy explains what happens to your information when you use the website, the web studio or the mobile app.',
    sections: [
      { h: 'Summary', p: ['No accounts. Anonymous visit counting (no cookies unless you allow them). No ads on the website; the Android app shows them only if you turn them on. Your diagrams stay on your device unless you choose a feature that sends them somewhere, which is explained below.'] },
      { h: 'Data stored on your device', p: [
        'Diagrams, your language and theme preferences, and (only if you tick "Remember the key") your AI API key are stored locally: in your browser (IndexedDB and local storage) or in the app\'s private storage on your phone.',
        'This data never leaves your device by itself. You can delete it at any time: in the browser by clearing site data, in the app from Settings › "Delete all my diagrams" or by uninstalling it. The app disables operating-system cloud backups of this data.',
      ] },
      { h: 'Data sent when you use optional features', p: [
        'Ask AI / AI repository analysis: your request text, your current diagram as text and, if you entered one, your API key are sent over an encrypted connection (HTTPS) to the Service\'s server route, which forwards them to the AI provider you chose and returns the answer. The server does not store them. The provider processes them under its own privacy policy.',
        'GitHub import: the repository address you enter is sent to the Service\'s server, which downloads public files from GitHub (api.github.com and raw.githubusercontent.com). GitHub may log those requests under its own policy.',
        'Feedback: when you press Send in the feedback form, the type (idea, bug, other), your message, the screenshot if you take one (only when you press the button and choose what to share), the email address if you give one, the page or screen you were on and your language are sent over HTTPS to the Service\'s server, which emails them to the operator through the email provider Resend. They are not stored in a database; the email stays in the operator\'s inbox until deleted. Your IP address is used only briefly, in memory, to limit how many messages can be sent. Do not include secrets or other people\'s personal data.',
        'Share links: the diagram is compressed into the link itself (after the "#"), so it is not sent to our server when someone opens it. Anyone you give the link to can read the diagram.',
      ] },
      { h: 'Analytics', p: [
        'Vercel Web Analytics (from the company that hosts the Service) counts page views without cookies: it stores nothing on your device and identifies a visit only by a hash that changes every day. It receives the page address, referrer, browser type, device type and country.',
        'Google Analytics 4 counts visits and how the tools are used (for example "template opened", "diagram exported" or "share link copied"), so we can see which features help and which confuse. Events carry only categories and counts, such as the export format or the number of shapes in ranges; never the contents of your diagrams, your code, AI prompts, file names or anything you type. By default it runs in Google\'s consent mode without cookies: Google receives the page address, your browser type, an approximate location derived from your IP address and the event, but nothing is stored on your device. Only if you click "Allow cookies" does it set first-party cookies to recognise return visits. You can change your mind by clearing this site\'s data. Google processes this data under its own privacy policy (policies.google.com/privacy).',
        'Diagram contents are never sent to either service.',
      ] },
      { h: 'Server logs', p: ['Like any website, the hosting provider that serves the Service may keep short-lived technical logs (such as IP address, time and requested page) to operate and secure the service. They are not used to identify or profile you.'] },
      { h: 'Cookies', p: ['The Service itself does not use tracking cookies. Local storage is used only for the preferences and data described above. The website shows no ads. In the Android app, ads are off by default: if you choose "Show ads to support the project", the ad network serving them may receive your device and usage details under its own privacy policy. Turning ads off stops them.'] },
      { h: 'Children', p: ['The Service is a general-purpose technical tool and is not directed at children under 13 (or the minimum age in your country). It does not knowingly collect personal data from anyone.'] },
      { h: 'Security', p: ['Connections to the Service use HTTPS, the website sends strict security headers (including a Content Security Policy), the app blocks unencrypted network traffic, and API keys are never written to the server. No system is perfectly secure, so avoid putting secrets or personal data in diagrams.'] },
      { h: 'Your rights', p: ['Because we do not hold personal data about you, most requests (access, correction, deletion) can be fulfilled directly on your device as described above. If you believe we process your personal data, contact the operator through the contact details published where you obtained the Service. You may also contact your local data-protection authority.'] },
      { h: 'Changes', p: ['If this policy changes we will update the date above, and the app will ask you to review it again.'] },
    ],
  },
  es: {
    title: 'Política de privacidad',
    updated: 'Última actualización: 7 de diciembre de 2026',
    intro: 'draw-as-code está diseñado para funcionar sin recopilar datos personales. Esta política explica qué ocurre con tu información cuando usas el sitio web, el estudio web o la app móvil.',
    sections: [
      { h: 'Resumen', p: ['Sin cuentas. Recuento anónimo de visitas (sin cookies salvo que las permitas). Sin anuncios en la web; la app de Android solo los muestra si los activas. Tus diagramas se quedan en tu dispositivo salvo que elijas una función que los envíe a algún sitio, como se explica abajo.'] },
      { h: 'Datos guardados en tu dispositivo', p: [
        'Los diagramas, tus preferencias de idioma y tema y (solo si marcas «Recordar la clave») tu clave de API de IA se guardan localmente: en tu navegador (IndexedDB y almacenamiento local) o en el almacenamiento privado de la app en tu teléfono.',
        'Estos datos nunca salen de tu dispositivo por sí solos. Puedes borrarlos cuando quieras: en el navegador, borrando los datos del sitio; en la app, desde Ajustes › «Eliminar todos mis diagramas» o desinstalándola. La app desactiva las copias de seguridad en la nube del sistema operativo para estos datos.',
      ] },
      { h: 'Datos que se envían al usar funciones opcionales', p: [
        'Pedir a la IA / análisis de repositorios con IA: el texto de tu petición, tu diagrama actual como texto y, si la introdujiste, tu clave de API se envían por una conexión cifrada (HTTPS) a la ruta del servidor del Servicio, que los reenvía al proveedor de IA que elegiste y devuelve la respuesta. El servidor no los guarda. El proveedor los trata según su propia política de privacidad.',
        'Importación desde GitHub: la dirección del repositorio que introduces se envía al servidor del Servicio, que descarga archivos públicos de GitHub (api.github.com y raw.githubusercontent.com). GitHub puede registrar esas peticiones según su propia política.',
        'Opiniones: al pulsar Enviar en el formulario de opinión, el tipo (idea, error, otro), tu mensaje, la captura si haces una (solo cuando pulsas el botón y eliges qué compartir), el email si lo indicas, la página o pantalla en la que estabas y tu idioma se envían por HTTPS al servidor del Servicio, que los manda por email al responsable mediante el proveedor de email Resend. No se guardan en ninguna base de datos; el email permanece en el buzón del responsable hasta que se borra. Tu dirección IP se usa solo un momento, en memoria, para limitar cuántos mensajes se pueden enviar. No incluyas secretos ni datos personales de otras personas.',
        'Enlaces para compartir: el diagrama se comprime dentro del propio enlace (después del «#»), así que no se envía a nuestro servidor cuando alguien lo abre. Cualquiera a quien des el enlace puede leer el diagrama.',
      ] },
      { h: 'Analítica', p: [
        'Vercel Web Analytics (de la empresa que aloja el Servicio) cuenta las páginas vistas sin cookies: no guarda nada en tu dispositivo e identifica una visita solo con un hash que cambia cada día. Recibe la dirección de la página, la página de origen, el tipo de navegador, el tipo de dispositivo y el país.',
        'Google Analytics 4 cuenta visitas y cómo se usan las herramientas (por ejemplo «plantilla abierta», «diagrama exportado» o «enlace copiado»), para saber qué funciones ayudan y cuáles confunden. Los eventos solo llevan categorías y recuentos, como el formato de exportación o el número de formas por rangos; nunca el contenido de tus diagramas, tu código, las instrucciones a la IA, nombres de archivo ni nada que escribas. Por defecto funciona en el modo de consentimiento de Google sin cookies: Google recibe la dirección de la página, el tipo de navegador, una ubicación aproximada derivada de tu dirección IP y el evento, pero no se guarda nada en tu dispositivo. Solo si pulsas «Permitir cookies» se guardan cookies propias para reconocer visitas repetidas. Puedes cambiar de opinión borrando los datos de este sitio. Google trata estos datos según su propia política de privacidad (policies.google.com/privacy).',
        'El contenido de los diagramas nunca se envía a ninguno de los dos servicios.',
      ] },
      { h: 'Registros del servidor', p: ['Como cualquier sitio web, el proveedor de alojamiento que sirve el Servicio puede guardar registros técnicos de corta duración (como la dirección IP, la hora y la página solicitada) para operar y proteger el servicio. No se usan para identificarte ni crear perfiles.'] },
      { h: 'Cookies', p: ['El Servicio en sí no usa cookies de seguimiento. El almacenamiento local se usa solo para las preferencias y datos descritos arriba. La web no muestra anuncios. En la app de Android los anuncios están desactivados por defecto: si eliges «Mostrar anuncios para apoyar el proyecto», la red publicitaria que los sirve puede recibir datos de tu dispositivo y de uso según su propia política de privacidad. Al desactivarlos dejan de mostrarse.'] },
      { h: 'Menores', p: ['El Servicio es una herramienta técnica de uso general y no está dirigido a menores de 13 años (o de la edad mínima de tu país). No recopila datos personales de nadie de forma consciente.'] },
      { h: 'Seguridad', p: ['Las conexiones con el Servicio usan HTTPS, el sitio web envía cabeceras de seguridad estrictas (incluida una Content Security Policy), la app bloquea el tráfico de red sin cifrar y las claves de API nunca se guardan en el servidor. Ningún sistema es perfectamente seguro, así que evita incluir secretos o datos personales en los diagramas.'] },
      { h: 'Tus derechos', p: ['Como no guardamos datos personales sobre ti, la mayoría de las solicitudes (acceso, rectificación, supresión) pueden atenderse directamente en tu dispositivo como se explica arriba. Si crees que tratamos datos personales tuyos, contacta con el operador mediante los datos de contacto publicados donde obtuviste el Servicio. También puedes acudir a tu autoridad local de protección de datos.'] },
      { h: 'Cambios', p: ['Si esta política cambia actualizaremos la fecha de arriba, y la app te pedirá que la revises de nuevo.'] },
    ],
  },
};

/** About page (website only): what the project is, who runs it, how it is paid for, how to get in touch. */
export const ABOUT: Record<Locale, LegalDoc> = {
  en: {
    title: 'About draw-as-code',
    updated: '',
    intro: 'draw-as-code is a free tool to draw technical and architecture diagrams, write them as code, and animate how data moves through them, step by step. It runs in your browser and on Android, with no account.',
    sections: [
      { h: 'Why it exists', p: [
        'Most architecture diagrams are static: boxes and arrows that hide the order in which things happen. Explaining a checkout, an OAuth login or a Kafka pipeline usually means pointing at a whiteboard and talking. draw-as-code turns that explanation into a flow you can play, pause and share.',
        'The same diagram is both a picture and plain text, so it can live next to the code, in a pull request or in documentation, and stay up to date.',
      ] },
      { h: 'What you can do with it', p: [
        'Draw on a canvas or write the diagram as code, with both views in sync. Start from 80 templates (system design, cloud, Kubernetes, BPMN, UML, ER, algorithms). Record flows by clicking, run steps in parallel, and export PNG, SVG, an animated GIF or MP4, or a link that opens the live diagram. Diagrams can also be generated with AI from a description or a GitHub repository.',
      ] },
      { h: 'Who makes it', p: [
        'draw-as-code is an independent project built and maintained by a single developer. There is no company, no investors and no sales team behind it.',
      ] },
      { h: 'How it is paid for', p: [
        'The tool is free and has no paid plan. It is supported by voluntary donations. The website has no ads; the Android app has optional ads that are off by default and only appear if you turn them on. Your diagrams are stored in your browser, not on a server.',
      ] },
      { h: 'Contact', p: [
        'Use the Feedback button in the studio to report a bug, ask a question or suggest a feature; you can attach a screenshot. Every message is read.',
      ] },
    ],
  },
  es: {
    title: 'Acerca de draw-as-code',
    updated: '',
    intro: 'draw-as-code es una herramienta gratuita para dibujar diagramas técnicos y de arquitectura, escribirlos como código y animar cómo se mueven los datos por ellos, paso a paso. Funciona en el navegador y en Android, sin cuenta.',
    sections: [
      { h: 'Por qué existe', p: [
        'La mayoría de los diagramas de arquitectura son estáticos: cajas y flechas que esconden el orden en que pasan las cosas. Explicar un pago, un inicio de sesión con OAuth o un pipeline de Kafka suele significar señalar una pizarra y hablar. draw-as-code convierte esa explicación en un flujo que puedes reproducir, pausar y compartir.',
        'El mismo diagrama es a la vez una imagen y texto plano, así que puede vivir junto al código, en un pull request o en la documentación, y mantenerse al día.',
      ] },
      { h: 'Qué puedes hacer', p: [
        'Dibuja en un lienzo o escribe el diagrama como código, con ambas vistas sincronizadas. Empieza desde 80 plantillas (diseño de sistemas, nube, Kubernetes, BPMN, UML, ER, algoritmos). Graba flujos con clics, ejecuta pasos en paralelo y exporta PNG, SVG, GIF animado o MP4, o un enlace que abre el diagrama en vivo. También se pueden generar diagramas con IA desde una descripción o un repositorio de GitHub.',
      ] },
      { h: 'Quién lo hace', p: [
        'draw-as-code es un proyecto independiente creado y mantenido por una sola persona desarrolladora. No hay empresa, inversores ni equipo comercial detrás.',
      ] },
      { h: 'Cómo se financia', p: [
        'La herramienta es gratuita y no tiene plan de pago. Se sostiene con donaciones voluntarias. La web no tiene anuncios; la app de Android tiene anuncios opcionales, desactivados por defecto, que solo aparecen si los activas. Tus diagramas se guardan en tu navegador, no en un servidor.',
      ] },
      { h: 'Contacto', p: [
        'Usa el botón Opinión del estudio para avisar de un error, hacer una pregunta o proponer una función; puedes adjuntar una captura. Se leen todos los mensajes.',
      ] },
    ],
  },
};
