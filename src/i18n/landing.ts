import type { Locale } from './index';

/** Landing page copy. `{n}` = number of templates, `{shapes}` = number of elements. */
export interface LandingCopy {
  metaTitle: string; metaDesc: string; ogDesc: string;
  nav: { features: string; how: string; templates: string; faq: string; open: string; home: string; main: string };
  hero: { eyebrow: string; h1a: string; h1b: string; lead: string; cta: string; browse: string; trust: string; window: string; live: string };
  audience: { label: string; items: string[] };
  features: { h2: string; lead: string; items: { title: string; text: string }[] };
  code: { h2: string; lead: string; bullets: string[]; aria: string };
  how: { h2: string; lead: string; steps: { title: string; text: string }[]; extras: string[] };
  templates: { h2: string; lead: string; all: string; flows: string; flow: string; nodes: string };
  faq: { h2: string; items: { q: string; a: string }[] };
  cta: { h2: string; lead: string; open: string; blank: string };
  footer: { studio: string; local: string; terms: string; privacy: string; about: string; language: string };
  heroDsl: string;
}

const HERO_EN = `title "Checkout"
direction LR
browser web "Web shop" comment="Where the customer clicks Buy"
gateway gw "API gateway" comment="Checks the login token, then routes the call"
service orders "Orders service" comment="Splits the order into three jobs that run at the same time"
service pay "Payments" comment="Charges the card: the slowest of the three"
service stock "Inventory" comment="Reserves the items in the warehouse"
database pg "Postgres" comment="The permanent record of every order"
queue q "Email queue" comment="Work for later, so checkout stays fast"
worker mail "Email worker" comment="Sends the receipt in the background"
web -> gw : HTTPS
gw -> orders
orders -> pay : charge
orders -> stock : reserve
orders -> pg : SQL
orders ~> q : enqueue
q ~> mail
flow "Checkout" color=#6366f1 {
  web -> gw "POST /orders" note="The customer clicks Buy and the browser sends the order"
  gw -> orders "verified" note="The gateway checks who is calling, then routes the request"
  orders -> pay "charge $42" 1.6s note="Three jobs start at the same time: charge the card, reserve the stock, save the order"
  & orders -> stock "reserve" 1s
  & orders -> pg "INSERT order" 800ms delay=250ms
  orders <- pay "paid" 600ms note="Each answer comes back when it is ready; the card payment takes longest"
  & orders <- stock "reserved" 600ms
  orders -> q "SendReceipt" note="The email is queued instead of sent now, so checkout stays fast"
  web <- gw "201 Created" note="The customer sees the confirmation right away"
  q -> mail "SendReceipt" note="Meanwhile, a background worker sends the receipt"
}`;

const HERO_ES = `title "Compra"
direction LR
browser web "Tienda web" comment="Donde el cliente pulsa Comprar"
gateway gw "API gateway" comment="Comprueba el token de sesión y enruta la llamada"
service orders "Servicio de pedidos" comment="Divide el pedido en tres tareas que ocurren a la vez"
service pay "Pagos" comment="Cobra la tarjeta: la más lenta de las tres"
service stock "Inventario" comment="Reserva los artículos en el almacén"
database pg "Postgres" comment="El registro permanente de cada pedido"
queue q "Cola de correos" comment="Trabajo para después, así la compra sigue siendo rápida"
worker mail "Worker de correo" comment="Envía el recibo en segundo plano"
web -> gw : HTTPS
gw -> orders
orders -> pay : cobrar
orders -> stock : reservar
orders -> pg : SQL
orders ~> q : encolar
q ~> mail
flow "Compra" color=#6366f1 {
  web -> gw "POST /orders" note="El cliente pulsa Comprar y el navegador envía el pedido"
  gw -> orders "verificado" note="El gateway comprueba quién llama y enruta la petición"
  orders -> pay "cobrar 42 €" 1.6s note="Tres tareas empiezan a la vez: cobrar la tarjeta, reservar el stock y guardar el pedido"
  & orders -> stock "reservar" 1s
  & orders -> pg "INSERT pedido" 800ms delay=250ms
  orders <- pay "pagado" 600ms note="Cada respuesta vuelve cuando está lista; el cobro es lo que más tarda"
  & orders <- stock "reservado" 600ms
  orders -> q "EnviarRecibo" note="El correo se encola en vez de enviarse ahora, así la compra sigue siendo rápida"
  web <- gw "201 Created" note="El cliente ve la confirmación al instante"
  q -> mail "EnviarRecibo" note="Mientras tanto, un worker en segundo plano envía el recibo"
}`;

export const LANDING: Record<Locale, LandingCopy> = {
  en: {
    metaTitle: 'Animated architecture diagrams as code · draw-as-code',
    metaDesc: 'Draw architecture, BPMN, ER, UML and network diagrams on a canvas or as code, then press Play: watch requests run step by step and in parallel. {n} free templates.',
    ogDesc: 'Architecture diagrams that move: watch the data flow, step by step and in parallel.',
    nav: { features: 'Features', how: 'How it works', templates: 'Templates', faq: 'FAQ', open: 'Open the studio', home: 'draw-as-code home', main: 'Main' },
    hero: {
      eyebrow: 'Architecture diagrams that move', h1a: 'Draw your system.', h1b: 'Watch the data flow.',
      lead: 'Sketch an architecture on a canvas or as code, then press Play: requests travel through it step by step, split into parallel paths when your system does, with plain-language captions that explain what happens and why.',
      cta: "Start drawing, it's free", browse: 'Browse {n} templates', trust: 'No sign-up needed · Runs in your browser · Sign in to save and share',
      window: 'Checkout · flow “Checkout” playing', live: 'Live',
    },
    audience: { label: 'Made for', items: ['Architecture reviews', 'Onboarding new engineers', 'Teaching & learning', 'System-design interviews', 'Docs & pull requests'] },
    features: {
      h2: 'A diagram that tells the story',
      lead: 'Static boxes and arrows hide the most important part: what actually happens, in what order. draw-as-code shows it.',
      items: [
        { title: 'Watch the data flow', text: 'Press Play and requests travel along the arrows, step by step: calls, replies and background work.' },
        { title: 'Parallel paths, real timing', text: 'One request can split into several at the same time, or several sources can send at once. Give each path its own travel time and start delay, so the slow call really finishes last.' },
        { title: 'Captions and comments', text: 'Every step can carry a plain-language caption, and every node a comment that pops up when the data reaches it.' },
        { title: 'Follow the flow', text: 'The camera zooms in on the step that is running and glides along with the data. Great for presenting.' },
        { title: 'Canvas and code, in sync', text: 'Drag shapes or type a tiny text language. Both stay in sync, so diagrams live happily in Git and code review.' },
        { title: 'Ask AI', text: 'Describe a system or a change in plain words. Claude (or any OpenAI-compatible model) writes it, checked by the real parser.' },
        { title: 'From a GitHub repo', text: 'Paste a repository URL and get a first diagram from its docker-compose or package files, no AI key needed.' },
        { title: 'Every element explains itself', text: '{shapes} elements, from load balancers to classes and enums, each with what it is, what it is for and how to use it.' },
        { title: 'Export anywhere', text: 'PNG, SVG, animated GIF and MP4 with captions, Mermaid, JSON. Import draw.io and Mermaid files too.' },
        { title: 'Share with one link', text: 'The whole diagram travels inside the link. Nothing is uploaded; whoever opens it gets their own copy.' },
      ],
    },
    code: {
      h2: 'Diagrams as code, without the pain',
      lead: 'A few readable lines describe the nodes, the arrows and the story. Edit the text and the canvas updates; drag on the canvas and the text updates. Keep it in Git, review it in pull requests, generate it with AI.',
      bullets: ['Errors are underlined as you type, and the canvas keeps the last valid version', 'note="…" captions each step, comment="…" explains each node', '& runs a step at the same time as the one before, delay=0.5s staggers it', 'Automatic layout: you never write coordinates'],
      aria: 'Example of the diagram language',
    },
    how: {
      h2: 'From idea to animated diagram in minutes', lead: 'New to diagrams? A two-minute guided tour builds your first one with you.',
      steps: [
        { title: 'Draw or describe', text: 'Start from one of {n} templates, drag shapes, write a few lines of code, ask the AI or import a repository.' },
        { title: 'Record the story', text: 'Click the nodes in the order the data travels. Group steps that happen together into one moment, then add a caption to each step.' },
        { title: 'Press Play and share', text: 'Present it live with the follow camera, send a link, or export a GIF for your docs and pull requests.' },
      ],
      extras: ['Guided tour', 'Import draw.io & Mermaid', 'Desktop, tablet & phone'],
    },
    templates: { h2: '{n} templates that already move', lead: 'Every template comes with animated flows, step captions and a comment on every node. Open one and press Play.', all: 'See all templates', flows: '{n} animated flows', flow: '1 animated flow', nodes: '{n} nodes' },
    faq: {
      h2: 'Questions',
      items: [
        { q: 'Is it free? Do I need an account?', a: 'Yes, it is free, and you can draw without an account. Sign in with Google when you want to save diagrams to your account, open them on any device, write reports and share them with your team.' },
        { q: 'Where are my diagrams stored?', a: 'Without an account, in your own browser (up to 5 diagrams), and nothing is uploaded unless you use the AI or GitHub features. Signed in, they are saved in your account, in projects that are public or private; diagrams from your browser move there only when you choose. Share links to a saved diagram follow its project: a private one opens only for your team.' },
        { q: 'Do I need an AI key?', a: 'No. Everything works without AI. If you want "Ask AI", paste your own Claude or OpenAI-compatible key, or use "Copy prompt" with any chatbot and paste the answer back.' },
        { q: 'Can I bring my draw.io or Mermaid diagrams?', a: 'Yes. Drop a .drawio file (AWS, Azure and GCP shapes are mapped) or a Mermaid flowchart onto the studio. You can export back to Mermaid too.' },
        { q: 'Can it show things that happen at the same time?', a: 'Yes. Steps can run in parallel: one service calling three others at once (fan-out), several sources sending together (fan-in), each with its own travel time and an optional start delay. The next step waits until the slowest one arrives, just like a real system.' },
        { q: 'Who is it for?', a: 'Engineers explaining a system, teams onboarding new people, teachers and students learning how things work, and anyone preparing for a system-design interview.' },
        { q: 'Does it work on a phone or tablet?', a: 'Yes. Panels turn into drawers, the play bar adapts, and the camera follows the flow automatically on small screens. There is also an Android app.' },
        { q: 'Which languages are available?', a: 'English and Spanish, in the website, the studio and the mobile app. Change it from the language menu at any time.' },
      ],
    },
    cta: { h2: 'See your system come alive', lead: 'Open the studio, pick a template and press Play. It takes ten seconds.', open: 'Open the studio', blank: 'Start from a blank canvas' },
    footer: { studio: 'Studio', local: 'Draw without an account, or sign in to save and share.', terms: 'Terms of use', privacy: 'Privacy policy', about: 'About', language: 'Language' },
    heroDsl: HERO_EN,
  },
  es: {
    metaTitle: 'Diagramas de arquitectura animados como código · draw-as-code',
    metaDesc: 'Diagramas de arquitectura, BPMN, ER, UML y de red en un lienzo o como código. Pulsa Reproducir y mira las peticiones paso a paso y en paralelo. {n} plantillas.',
    ogDesc: 'Diagramas de arquitectura que se mueven: mira fluir los datos, paso a paso y en paralelo.',
    nav: { features: 'Funciones', how: 'Cómo funciona', templates: 'Plantillas', faq: 'Preguntas', open: 'Abrir el estudio', home: 'Inicio de draw-as-code', main: 'Principal' },
    hero: {
      eyebrow: 'Diagramas de arquitectura que se mueven', h1a: 'Dibuja tu sistema.', h1b: 'Mira fluir los datos.',
      lead: 'Diseña una arquitectura en un lienzo o como código y pulsa Reproducir: las peticiones la recorren paso a paso, se dividen en caminos paralelos cuando tu sistema lo hace, con subtítulos sencillos que explican qué pasa y por qué.',
      cta: 'Empieza a dibujar, es gratis', browse: 'Ver {n} plantillas', trust: 'Sin registro obligatorio · Funciona en tu navegador · Inicia sesión para guardar y compartir',
      window: 'Compra · reproduciendo el flujo «Compra»', live: 'En vivo',
    },
    audience: { label: 'Pensado para', items: ['Revisiones de arquitectura', 'Incorporar nuevos ingenieros', 'Enseñar y aprender', 'Entrevistas de diseño de sistemas', 'Documentación y pull requests'] },
    features: {
      h2: 'Un diagrama que cuenta la historia',
      lead: 'Las cajas y flechas estáticas ocultan lo más importante: qué ocurre de verdad y en qué orden. draw-as-code lo muestra.',
      items: [
        { title: 'Mira fluir los datos', text: 'Pulsa Reproducir y las peticiones recorren las flechas paso a paso: llamadas, respuestas y trabajo en segundo plano.' },
        { title: 'Caminos en paralelo, tiempos reales', text: 'Una petición puede dividirse en varias a la vez, o varios orígenes pueden enviar al mismo tiempo. Da a cada camino su tiempo de viaje y su retraso de salida, para que la llamada lenta termine de verdad la última.' },
        { title: 'Subtítulos y comentarios', text: 'Cada paso puede llevar un subtítulo sencillo, y cada nodo un comentario que aparece cuando los datos llegan a él.' },
        { title: 'Sigue el flujo', text: 'La cámara se acerca al paso que se está ejecutando y se desliza con los datos. Ideal para presentar.' },
        { title: 'Lienzo y código, sincronizados', text: 'Arrastra formas o escribe un pequeño lenguaje de texto. Ambos se mantienen sincronizados, así los diagramas viven en Git y en las revisiones de código.' },
        { title: 'Pide a la IA', text: 'Describe un sistema o un cambio con tus palabras. Claude (o cualquier modelo compatible con OpenAI) lo escribe, y el analizador real lo comprueba.' },
        { title: 'Desde un repositorio de GitHub', text: 'Pega la URL de un repositorio y obtén un primer diagrama a partir de su docker-compose o sus archivos de paquetes, sin clave de IA.' },
        { title: 'Cada elemento se explica solo', text: '{shapes} elementos, de balanceadores de carga a clases y enums, cada uno con qué es, para qué sirve y cómo usarlo.' },
        { title: 'Exporta a donde quieras', text: 'PNG, SVG, GIF animado y MP4 con subtítulos, Mermaid, JSON. También importa archivos de draw.io y Mermaid.' },
        { title: 'Comparte con un enlace', text: 'El diagrama entero viaja dentro del enlace. No se sube nada; quien lo abre recibe su propia copia.' },
      ],
    },
    code: {
      h2: 'Diagramas como código, sin sufrir',
      lead: 'Unas pocas líneas legibles describen los nodos, las flechas y la historia. Edita el texto y el lienzo se actualiza; arrastra en el lienzo y el texto se actualiza. Guárdalo en Git, revísalo en pull requests, genéralo con IA.',
      bullets: ['Los errores se subrayan mientras escribes, y el lienzo conserva la última versión válida', 'note="…" pone subtítulo a cada paso, comment="…" explica cada nodo', '& hace que un paso ocurra a la vez que el anterior, delay=0.5s lo retrasa', 'Diseño automático: nunca escribes coordenadas'],
      aria: 'Ejemplo del lenguaje de diagramas',
    },
    how: {
      h2: 'De la idea al diagrama animado en minutos', lead: '¿Nuevo en diagramas? Un tour guiado de dos minutos crea el primero contigo.',
      steps: [
        { title: 'Dibuja o describe', text: 'Empieza con una de las {n} plantillas, arrastra formas, escribe unas líneas de código, pide a la IA o importa un repositorio.' },
        { title: 'Graba la historia', text: 'Haz clic en los nodos en el orden en que viajan los datos. Agrupa en un mismo momento los pasos que ocurren a la vez y añade un subtítulo a cada paso.' },
        { title: 'Pulsa Reproducir y comparte', text: 'Preséntalo en vivo con la cámara que sigue el flujo, envía un enlace o exporta un GIF para tu documentación y tus pull requests.' },
      ],
      extras: ['Tour guiado', 'Importa draw.io y Mermaid', 'Ordenador, tableta y móvil'],
    },
    templates: { h2: '{n} plantillas que ya se mueven', lead: 'Cada plantilla trae flujos animados, subtítulos en cada paso y un comentario en cada nodo. Abre una y pulsa Reproducir.', all: 'Ver todas las plantillas', flows: '{n} flujos animados', flow: '1 flujo animado', nodes: '{n} nodos' },
    faq: {
      h2: 'Preguntas',
      items: [
        { q: '¿Es gratis? ¿Necesito una cuenta?', a: 'Sí, es gratis y puedes dibujar sin cuenta. Inicia sesión con Google cuando quieras guardar diagramas en tu cuenta, abrirlos en cualquier dispositivo, escribir reportes y compartirlos con tu equipo.' },
        { q: '¿Dónde se guardan mis diagramas?', a: 'Sin cuenta, en tu propio navegador (hasta 5 diagramas), y no se sube nada salvo que uses las funciones de IA o GitHub. Con sesión iniciada, se guardan en tu cuenta, en proyectos públicos o privados; los diagramas de tu navegador solo pasan allí cuando tú lo eliges. Los enlaces a un diagrama guardado siguen a su proyecto: uno privado solo se abre para tu equipo.' },
        { q: '¿Necesito una clave de IA?', a: 'No. Todo funciona sin IA. Si quieres usar «Pedir a la IA», pega tu propia clave de Claude o de un servicio compatible con OpenAI, o usa «Copiar prompt» con cualquier chatbot y pega la respuesta.' },
        { q: '¿Puedo traer mis diagramas de draw.io o Mermaid?', a: 'Sí. Suelta un archivo .drawio (las formas de AWS, Azure y GCP se convierten) o un diagrama de flujo de Mermaid en la ventana. También puedes exportar a Mermaid.' },
        { q: '¿Puede mostrar cosas que ocurren a la vez?', a: 'Sí. Los pasos pueden ir en paralelo: un servicio que llama a otros tres a la vez, o varios orígenes que envían juntos, cada uno con su tiempo de viaje y un retraso de salida opcional. El siguiente paso espera a que llegue el más lento, como en un sistema real.' },
        { q: '¿Para quién es?', a: 'Para ingenieros que explican un sistema, equipos que incorporan gente nueva, profesores y estudiantes que aprenden cómo funcionan las cosas, y cualquiera que prepare una entrevista de diseño de sistemas.' },
        { q: '¿Funciona en el móvil o la tableta?', a: 'Sí. Los paneles se convierten en cajones, la barra de reproducción se adapta y la cámara sigue el flujo automáticamente en pantallas pequeñas. También hay una app para Android.' },
        { q: '¿En qué idiomas está?', a: 'En inglés y español, en la web, el estudio y la app móvil. Cámbialo desde el menú de idioma cuando quieras.' },
      ],
    },
    cta: { h2: 'Mira cómo cobra vida tu sistema', lead: 'Abre el estudio, elige una plantilla y pulsa Reproducir. Son diez segundos.', open: 'Abrir el estudio', blank: 'Empezar en un lienzo en blanco' },
    footer: { studio: 'Estudio', local: 'Dibuja sin cuenta, o inicia sesión para guardar y compartir.', terms: 'Términos de uso', privacy: 'Política de privacidad', about: 'Acerca de', language: 'Idioma' },
    heroDsl: HERO_ES,
  },
};
