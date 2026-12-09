import type { Locale } from './index';

/**
 * Copy for the "diagram as code" guide (/diagram-as-code and /es/diagram-as-code).
 * Every claim here must stay true to the product: the syntax rows mirror src/dsl/parser.ts,
 * and the import/export list mirrors src/io and the export dialog.
 */

export interface DacCopy {
  metaTitle: string;
  metaDesc: string;
  crumb: string;
  home: string;
  eyebrow: string;
  h1: string;
  lead: string;
  cta: string;
  ctaExample: string;
  whatH: string;
  whatP: string[];
  exampleH: string;
  exampleP: string;
  codeLabel: string;
  resultLabel: string;
  live: string;
  whyH: string;
  why: { title: string; text: string }[];
  syntaxH: string;
  syntaxP: string;
  syntaxCols: [string, string];
  syntax: { code: string; text: string }[];
  shapesNote: string;
  compareH: string;
  compareP: string;
  compareCols: [string, string, string];
  compare: { tool: string; known: string; pick: string }[];
  togetherP: string;
  stepsH: string;
  steps: { title: string; text: string }[];
  templatesH: string;
  templatesP: string;
  allTemplates: string;
  faqH: string;
  faq: { q: string; a: string }[];
  endH: string;
  endP: string;
  footerLink: string;
}

const EXAMPLE_EN = `title "Sign-up"
direction LR

browser web "Web app"
gateway api "API gateway" comment="Checks, then routes"
vpc backend "Backend" {
  service users "Users service" comment="Creates the account"
  database db "Users DB"
}
queue q "Email queue"
worker mail "Email worker"

web -> api : HTTPS
api -> users
users -> db : INSERT
users ~> q : user.created
q ~> mail

flow "Create account" color=#6366f1 {
  web -> api "POST /signup"
  api -> users note="Passed on by the gateway"
  users -> db "INSERT user"
  users -> q "user.created" note="Queued: no waiting"
  & web <- api "201 Created"
  q -> mail "Send welcome email"
}`;

const EXAMPLE_ES = `title "Registro"
direction LR

browser web "App web"
gateway api "API gateway" comment="Revisa y encamina"
vpc backend "Backend" {
  service users "Servicio de usuarios" comment="Crea la cuenta"
  database db "BD de usuarios"
}
queue q "Cola de correos"
worker mail "Worker de correo"

web -> api : HTTPS
api -> users
users -> db : INSERT
users ~> q : user.created
q ~> mail

flow "Crear cuenta" color=#6366f1 {
  web -> api "POST /signup"
  api -> users note="El gateway la pasa"
  users -> db "INSERT usuario"
  users -> q "user.created" note="A la cola: sin esperas"
  & web <- api "201 Created"
  q -> mail "Correo de bienvenida"
}`;

export const DAC_EXAMPLE: Record<Locale, string> = { en: EXAMPLE_EN, es: EXAMPLE_ES };

/** Template ids shown as "more examples" (each one is a full diagram written as code). */
export const DAC_TEMPLATES = ['microservices', 'oauth', 'saga', 'kubernetes', 'tls-handshake', 'cicd'];

export const DAC: Record<Locale, DacCopy> = {
  en: {
    metaTitle: 'Diagram as code: write it, then watch it run',
    metaDesc: 'Write architecture diagrams as plain text, then press Play to watch requests flow. Free diagram-as-code editor with canvas sync, Mermaid import, GIF/MP4 export.',
    crumb: 'Diagram as code',
    home: 'Home',
    eyebrow: 'Diagram as code',
    h1: 'Diagram as code that you can watch run',
    lead: 'Describe your system in a few lines of text and draw-as-code draws it. Add a flow and press Play: each request travels along the arrows, with a caption that says what is happening. Free, in your browser, no sign-up.',
    cta: 'Open the editor',
    ctaExample: 'Open this example',
    whatH: 'What is diagram as code?',
    whatP: [
      'Diagram as code means writing a diagram as text instead of dragging boxes around. A short line like users -> db : INSERT becomes two shapes and a labelled arrow, and a layout engine places everything for you.',
      'Because the diagram is text, it can live next to your code: you can review it in a pull request, see exactly what changed, copy it into documentation and keep it up to date as the system changes.',
    ],
    exampleH: 'A complete example',
    exampleP: 'These 25 lines are the whole diagram below: the parts, the arrows between them and an animated "Create account" flow. It is running live on this page.',
    codeLabel: 'signup.dac',
    resultLabel: 'Result · playing the "Create account" flow',
    live: 'Live',
    whyH: 'Why write diagrams as code here',
    why: [
      { title: 'Flows that move', text: 'A flow is a list of steps. Press Play and each one travels along its arrow, with a caption. Steps can run in parallel with their own timing and start delay, and responses travel back.' },
      { title: 'Code and canvas stay in sync', text: 'Edit the text and the canvas updates; drag a shape or draw an arrow on the canvas and the code updates. Use whichever is faster for the change.' },
      { title: 'Architecture shapes built in', text: 'Services, databases, queues, caches, gateways, load balancers, users, cloud groups such as VPCs and regions, and more. Each keyword picks its icon.' },
      { title: 'Explains itself', text: 'Add comment="..." to a part and note="..." to a step. Readers see what each piece does and why each request happens.' },
      { title: 'Share and export', text: 'Export PNG, SVG, animated GIF or MP4, Mermaid or JSON, or copy a link that carries the whole diagram.' },
      { title: 'Nothing to install', text: 'It runs in the browser on desktop, tablet and phone. Without an account your diagrams stay in your browser; sign in to keep them in your account and open them anywhere.' },
    ],
    syntaxH: 'The syntax in one table',
    syntaxP: 'One statement per line. Anything after # is a comment.',
    syntaxCols: ['Write', 'What it does'],
    syntax: [
      { code: 'title "Checkout"', text: 'Names the diagram.' },
      { code: 'direction LR', text: 'Lays it out left to right (LR) or top to bottom (TB).' },
      { code: 'service orders "Orders API"', text: 'A part: shape keyword, id, optional label.' },
      { code: 'database db "Postgres" comment="Every order"', text: 'Adds a description shown on the part.' },
      { code: 'vpc prod "Production" { … }', text: 'A group (VPC, region, subnet…) around the parts inside the braces.' },
      { code: 'entity customers "Customers" { … }', text: 'A table or entity: write one field per line inside the braces, e.g. id uuid PK (ER diagrams, database schemas).' },
      { code: 'lane sales "Sales" { … }', text: 'A swimlane: lanes stack as bands, optionally inside a pool (BPMN, workflows).' },
      { code: 'web -> api : HTTPS', text: 'A request arrow with a label.' },
      { code: 'orders ~> queue', text: 'An asynchronous message (dashed arrow).' },
      { code: 'lb => app', text: 'An emphasised, thicker arrow.' },
      { code: 'lb -> app1, app2, app3', text: 'One arrow to each target (fan-out).' },
      { code: 'flow "Checkout" color=#22c55e { … }', text: 'An animated flow: the steps inside play in order.' },
      { code: 'web -> api "POST /orders" 800ms', text: 'A step, with an optional label and duration.' },
      { code: 'users -> db note="Loads the profile"', text: 'A caption shown while the step plays.' },
      { code: '& api -> cache', text: 'Runs at the same time as the step before it.' },
      { code: '& api -> queue delay=0.5s', text: 'Runs in parallel but leaves half a second later.' },
      { code: 'web <- api "201 Created"', text: 'A step that travels back, such as a response.' },
    ],
    shapesNote: 'The shape keyword sets the icon: browser, mobile, user, dns, cdn, gateway, loadbalancer, service, server, function, database, cache, queue, worker, storage, BPMN events and gateways, routers, switches and many more. The studio lists them all.',
    compareH: 'How it compares with other diagram-as-code tools',
    compareP: 'Each tool has a different focus. A quick, fair guide:',
    compareCols: ['Tool', 'Best known for', 'Pick draw-as-code when'],
    compare: [
      { tool: 'Mermaid', known: 'Many diagram types (flowcharts, sequence, Gantt…) that render inside Markdown on GitHub, GitLab and many docs sites.', pick: 'You want an architecture picture with real component icons and requests you can play step by step.' },
      { tool: 'PlantUML', known: 'A long-standing tool for UML: sequence, class, component and other standard diagrams.', pick: 'You want something visual for people who don’t know UML, with plain-language captions.' },
      { tool: 'D2', known: 'A modern declarative diagram language with several layout engines and themes.', pick: 'You want to edit on a canvas as well as in code, and to show how data moves.' },
      { tool: 'Structurizr', known: 'The C4 model: one model of the software, shown as several views.', pick: 'You want a single diagram that explains a flow, ready in minutes, with nothing to set up.' },
    ],
    togetherP: 'Already using Mermaid? Drop a Mermaid flowchart (or a draw.io file) onto the studio to import it, and export back to Mermaid when you need it in Markdown.',
    stepsH: 'Start in three steps',
    steps: [
      { title: 'Write or pick', text: 'Open the editor and type in the code panel, start from a template, or paste a Mermaid flowchart.' },
      { title: 'Add a flow', text: 'List the steps of one request inside flow "…" { }. Add note="…" to explain the important ones.' },
      { title: 'Play and share', text: 'Press Play, then export a GIF or MP4, or copy a link to send to your team.' },
    ],
    templatesH: 'More diagrams written as code',
    templatesP: 'Every template is a complete diagram as code, with flows. Open one to read its code and press Play.',
    allTemplates: 'All templates',
    faqH: 'Questions',
    faq: [
      { q: 'Is it free?', a: 'Yes. The editor, templates and exports are free and need no account.' },
      { q: 'Where are my diagrams saved?', a: 'Without an account, in your browser’s storage on your device, and nothing is uploaded unless you use AI generation or GitHub import, which you start yourself. If you sign in, the diagrams you save are kept in your account, in public or private projects.' },
      { q: 'Can I keep diagrams in Git?', a: 'Yes. The code is plain text: copy it from the code panel into a file in your repository, or export JSON. Paste it back into the code panel to keep editing.' },
      { q: 'Do I have to learn the syntax?', a: 'No. You can draw everything on the canvas and the code is written for you. You can also describe a system in a sentence and let the AI draft it.' },
      { q: 'Can I use it with Mermaid or draw.io?', a: 'You can import Mermaid flowcharts and draw.io files, and export to Mermaid.' },
    ],
    endH: 'Write your first diagram',
    endP: 'It takes about a minute. Start from the example above or from a blank page.',
    footerLink: 'Diagram as code',
  },
  es: {
    metaTitle: 'Diagramas como código que puedes ver en acción',
    metaDesc: 'Escribe diagramas de arquitectura como texto y pulsa Reproducir para ver fluir las peticiones. Editor gratuito con lienzo sincronizado, importa Mermaid, exporta GIF/MP4.',
    crumb: 'Diagramas como código',
    home: 'Inicio',
    eyebrow: 'Diagramas como código',
    h1: 'Diagramas como código que puedes ver en acción',
    lead: 'Describe tu sistema en unas pocas líneas de texto y draw-as-code lo dibuja. Añade un flujo y pulsa Reproducir: cada petición recorre las flechas, con un subtítulo que explica qué está pasando. Gratis, en tu navegador y sin registro.',
    cta: 'Abrir el editor',
    ctaExample: 'Abrir este ejemplo',
    whatH: '¿Qué es un diagrama como código?',
    whatP: [
      'Un diagrama como código se escribe como texto en lugar de arrastrar cajas. Una línea corta como users -> db : INSERT se convierte en dos formas y una flecha con etiqueta, y un motor de diseño lo coloca todo por ti.',
      'Como el diagrama es texto, puede vivir junto a tu código: puedes revisarlo en un pull request, ver exactamente qué cambió, copiarlo a la documentación y mantenerlo al día cuando el sistema cambia.',
    ],
    exampleH: 'Un ejemplo completo',
    exampleP: 'Estas 25 líneas son todo el diagrama de abajo: las piezas, las flechas entre ellas y un flujo animado «Crear cuenta». Se está reproduciendo en vivo en esta página.',
    codeLabel: 'registro.dac',
    resultLabel: 'Resultado · reproduciendo el flujo «Crear cuenta»',
    live: 'En vivo',
    whyH: 'Por qué escribir diagramas como código aquí',
    why: [
      { title: 'Flujos que se mueven', text: 'Un flujo es una lista de pasos. Pulsa Reproducir y cada uno recorre su flecha, con un subtítulo. Los pasos pueden ir en paralelo, con sus propios tiempos y retraso de salida, y las respuestas viajan de vuelta.' },
      { title: 'Código y lienzo sincronizados', text: 'Edita el texto y el lienzo cambia; mueve una forma o dibuja una flecha en el lienzo y el código cambia. Usa lo que sea más rápido para cada cambio.' },
      { title: 'Formas de arquitectura incluidas', text: 'Servicios, bases de datos, colas, cachés, gateways, balanceadores, usuarios, grupos de nube como VPC y regiones, y más. Cada palabra clave elige su icono.' },
      { title: 'Se explica solo', text: 'Añade comment="..." a una pieza y note="..." a un paso. Quien lo lea verá qué hace cada parte y por qué ocurre cada petición.' },
      { title: 'Comparte y exporta', text: 'Exporta a PNG, SVG, GIF animado o MP4, Mermaid o JSON, o copia un enlace que lleva el diagrama completo.' },
      { title: 'Nada que instalar', text: 'Funciona en el navegador, en ordenador, tableta y móvil. Sin cuenta tus diagramas se quedan en tu navegador; inicia sesión para guardarlos en tu cuenta y abrirlos en cualquier sitio.' },
    ],
    syntaxH: 'La sintaxis en una tabla',
    syntaxP: 'Una instrucción por línea. Lo que va después de # es un comentario.',
    syntaxCols: ['Escribe', 'Qué hace'],
    syntax: [
      { code: 'title "Compra"', text: 'Da nombre al diagrama.' },
      { code: 'direction LR', text: 'Lo ordena de izquierda a derecha (LR) o de arriba abajo (TB).' },
      { code: 'service orders "API de pedidos"', text: 'Una pieza: palabra de forma, id y etiqueta opcional.' },
      { code: 'database db "Postgres" comment="Cada pedido"', text: 'Añade una descripción que se ve en la pieza.' },
      { code: 'vpc prod "Producción" { … }', text: 'Un grupo (VPC, región, subred…) alrededor de las piezas entre llaves.' },
      { code: 'entity clientes "Clientes" { … }', text: 'Una tabla o entidad: escribe un campo por línea entre las llaves, p. ej. id uuid PK (diagramas ER, esquemas de base de datos).' },
      { code: 'lane ventas "Ventas" { … }', text: 'Un carril: los carriles se apilan como franjas, opcionalmente dentro de un pool (BPMN, flujos de trabajo).' },
      { code: 'web -> api : HTTPS', text: 'Una flecha de petición con etiqueta.' },
      { code: 'orders ~> queue', text: 'Un mensaje asíncrono (flecha discontinua).' },
      { code: 'lb => app', text: 'Una flecha destacada, más gruesa.' },
      { code: 'lb -> app1, app2, app3', text: 'Una flecha a cada destino (fan-out).' },
      { code: 'flow "Compra" color=#22c55e { … }', text: 'Un flujo animado: los pasos de dentro se reproducen en orden.' },
      { code: 'web -> api "POST /orders" 800ms', text: 'Un paso, con etiqueta y duración opcionales.' },
      { code: 'users -> db note="Carga el perfil"', text: 'Un subtítulo que se ve mientras se reproduce el paso.' },
      { code: '& api -> cache', text: 'Ocurre al mismo tiempo que el paso anterior.' },
      { code: '& api -> queue delay=0.5s', text: 'Va en paralelo, pero sale medio segundo después.' },
      { code: 'web <- api "201 Created"', text: 'Un paso que viaja de vuelta, como una respuesta.' },
    ],
    shapesNote: 'La palabra de forma elige el icono: browser, mobile, user, dns, cdn, gateway, loadbalancer, service, server, function, database, cache, queue, worker, storage y muchas más. El estudio las muestra todas.',
    compareH: 'Comparado con otras herramientas de diagramas como código',
    compareP: 'Cada herramienta tiene un enfoque distinto. Una guía rápida y justa:',
    compareCols: ['Herramienta', 'Conocida por', 'Elige draw-as-code cuando'],
    compare: [
      { tool: 'Mermaid', known: 'Muchos tipos de diagrama (flujo, secuencia, Gantt…) que se ven dentro de Markdown en GitHub, GitLab y muchos sitios de documentación.', pick: 'Quieres un dibujo de arquitectura con iconos reales y peticiones que puedes reproducir paso a paso.' },
      { tool: 'PlantUML', known: 'Una herramienta veterana para UML: secuencia, clases, componentes y otros diagramas estándar.', pick: 'Quieres algo visual para gente que no conoce UML, con subtítulos en lenguaje sencillo.' },
      { tool: 'D2', known: 'Un lenguaje declarativo moderno, con varios motores de diseño y temas.', pick: 'Quieres editar tanto en un lienzo como en código, y mostrar cómo se mueven los datos.' },
      { tool: 'Structurizr', known: 'El modelo C4: un único modelo del software, mostrado en varias vistas.', pick: 'Quieres un solo diagrama que explique un flujo, listo en minutos y sin configurar nada.' },
    ],
    togetherP: '¿Ya usas Mermaid? Suelta un diagrama de flujo de Mermaid (o un archivo de draw.io) en el estudio para importarlo, y exporta a Mermaid cuando lo necesites en Markdown.',
    stepsH: 'Empieza en tres pasos',
    steps: [
      { title: 'Escribe o elige', text: 'Abre el editor y escribe en el panel de código, parte de una plantilla o pega un diagrama de flujo de Mermaid.' },
      { title: 'Añade un flujo', text: 'Enumera los pasos de una petición dentro de flow "…" { }. Añade note="…" para explicar los importantes.' },
      { title: 'Reproduce y comparte', text: 'Pulsa Reproducir y exporta un GIF o MP4, o copia un enlace para tu equipo.' },
    ],
    templatesH: 'Más diagramas escritos como código',
    templatesP: 'Cada plantilla es un diagrama completo como código, con flujos. Abre una para leer su código y pulsa Reproducir.',
    allTemplates: 'Todas las plantillas',
    faqH: 'Preguntas',
    faq: [
      { q: '¿Es gratis?', a: 'Sí. El editor, las plantillas y las exportaciones son gratis y no necesitas cuenta.' },
      { q: '¿Dónde se guardan mis diagramas?', a: 'Sin cuenta, en el almacenamiento de tu navegador, en tu dispositivo, y no se sube nada salvo que uses la generación con IA o la importación desde GitHub, que inicias tú. Si inicias sesión, los diagramas que guardas se conservan en tu cuenta, en proyectos públicos o privados.' },
      { q: '¿Puedo guardar los diagramas en Git?', a: 'Sí. El código es texto: cópialo del panel de código a un archivo de tu repositorio, o exporta JSON. Pégalo de nuevo en el panel de código para seguir editando.' },
      { q: '¿Tengo que aprender la sintaxis?', a: 'No. Puedes dibujarlo todo en el lienzo y el código se escribe solo. También puedes describir un sistema en una frase y dejar que la IA haga un borrador.' },
      { q: '¿Funciona con Mermaid o draw.io?', a: 'Puedes importar diagramas de flujo de Mermaid y archivos de draw.io, y exportar a Mermaid.' },
    ],
    endH: 'Escribe tu primer diagrama',
    endP: 'Lleva más o menos un minuto. Empieza con el ejemplo de arriba o con una página en blanco.',
    footerLink: 'Diagramas como código',
  },
};
