import type { GroupKind, NodeKind } from '../model/types';
import type { Locale } from '.';

/**
 * Public pages for each kind of diagram people search for (/diagrams/<slug>, /es/diagrams/<slug>):
 * "BPMN diagram", "ER diagram", "network diagram"... Each page has its own copy, its symbols
 * (taken from the shape docs), a live example and the matching templates. A unit test checks
 * that every symbol, example and template id here exists.
 */

export interface TypeCopy {
  metaTitle: string;
  metaDesc: string;
  /** Short name: breadcrumb, hub card, footer link. */
  name: string;
  h1: string;
  lead: string;
  whatH: string;
  whatP: string[];
  steps: { title: string; text: string }[];
  faq: { q: string; a: string }[];
}

export interface DiagramType {
  slug: string;
  /** Shapes and containers listed in the symbols table, with their DSL keyword. */
  symbols: { nodes: NodeKind[]; groups: GroupKind[] };
  /** Template played live on the page. */
  example: string;
  templates: string[];
  en: TypeCopy;
  es: TypeCopy;
}

export const DIAGRAMS_PATH = '/diagrams';
export const diagramTypePath = (slug: string) => `${DIAGRAMS_PATH}/${slug}`;

export const DIAGRAM_TYPES: DiagramType[] = [
  {
    slug: 'bpmn',
    symbols: { nodes: ['startevent', 'task', 'xor', 'parallel', 'timer', 'msgevent', 'subprocess', 'dataobject', 'endevent'], groups: ['pool', 'lane'] },
    example: 'bpmn-order',
    templates: ['bpmn-order', 'bpmn-loan', 'process-procure-to-pay', 'process-hiring', 'swimlane-onboarding', 'workflow-expense'],
    en: {
      metaTitle: 'BPMN diagram tool: draw animated BPMN online, free',
      metaDesc: 'Draw BPMN 2.0 diagrams online for free: pools, lanes, events, tasks and gateways. Write them as text or on a canvas, then press Play to walk the process.',
      name: 'BPMN diagrams',
      h1: 'Draw BPMN diagrams that walk through the process',
      lead: 'Pools, lanes, start and end events, tasks, exclusive and parallel gateways. Draw a BPMN process on the canvas or write it in a few lines of text, then press Play: a token moves through every path, with a caption for each step.',
      whatH: 'What is a BPMN diagram?',
      whatP: [
        'BPMN (Business Process Model and Notation) is the standard notation for business processes. A BPMN diagram shows what starts a process, the tasks in it, the decisions that change its route, who does each step and how it ends.',
        'Pools stand for organisations or participants and lanes for roles inside them. Events are circles, tasks are rounded boxes and gateways are diamonds: an X for an exclusive choice, a + for work that runs in parallel. Messages between pools are dashed arrows.',
      ],
      steps: [
        { title: 'Start from a template', text: 'Open the order fulfilment or loan approval BPMN template, or start blank and drag events, tasks and gateways from the Business process (BPMN) section.' },
        { title: 'Put each step in its lane', text: 'Wrap tasks in `lane sales "Sales" { … }` and lanes in a pool. Lanes stack as bands automatically, in process order.' },
        { title: 'Play every path', text: 'Add a flow per scenario (happy path, rejection) and press Play. Export the diagram as PNG, SVG, an animated GIF or an MP4.' },
      ],
      faq: [
        { q: 'Is this BPMN tool free?', a: 'Yes. It runs in your browser and needs no account; without one, your diagrams stay on your device. Sign in to save them to your account and share them.' },
        { q: 'Which BPMN elements are supported?', a: 'Pools, lanes, start, end, timer and message events, tasks, sub-processes, exclusive (XOR) and parallel (AND) gateways, data objects, sequence flows and message flows. It covers the elements most process diagrams use; it does not execute BPMN XML.' },
        { q: 'Can I write BPMN as code?', a: 'Yes. Every diagram is plain text: `startevent`, `task`, `xor` and `lane` are keywords, and arrows are `a -> b`. The canvas and the text stay in sync both ways.' },
      ],
    },
    es: {
      metaTitle: 'Herramienta BPMN: dibuja diagramas BPMN animados gratis',
      metaDesc: 'Dibuja diagramas BPMN 2.0 online y gratis: pools, carriles, eventos, tareas y compuertas. Escríbelos como texto o en el lienzo y pulsa Reproducir para recorrer el proceso.',
      name: 'Diagramas BPMN',
      h1: 'Dibuja diagramas BPMN que recorren el proceso',
      lead: 'Pools, carriles, eventos de inicio y fin, tareas y compuertas exclusivas y paralelas. Dibuja un proceso BPMN en el lienzo o escríbelo en unas líneas de texto y pulsa Reproducir: un testigo recorre cada camino, con un subtítulo en cada paso.',
      whatH: '¿Qué es un diagrama BPMN?',
      whatP: [
        'BPMN (Business Process Model and Notation) es la notación estándar para procesos de negocio. Un diagrama BPMN muestra qué inicia un proceso, sus tareas, las decisiones que cambian la ruta, quién hace cada paso y cómo termina.',
        'Los pools representan organizaciones o participantes y los carriles, roles dentro de ellos. Los eventos son círculos, las tareas cajas redondeadas y las compuertas rombos: una X para una elección exclusiva y un + para trabajo en paralelo. Los mensajes entre pools son flechas discontinuas.',
      ],
      steps: [
        { title: 'Empieza con una plantilla', text: 'Abre la plantilla BPMN de preparación de pedidos o de aprobación de préstamos, o empieza en blanco y arrastra eventos, tareas y compuertas desde la sección Procesos de negocio (BPMN).' },
        { title: 'Pon cada paso en su carril', text: 'Envuelve las tareas en `lane ventas "Ventas" { … }` y los carriles en un pool. Los carriles se apilan como franjas automáticamente, en el orden del proceso.' },
        { title: 'Reproduce cada camino', text: 'Añade un flujo por escenario (camino feliz, rechazo) y pulsa Reproducir. Exporta el diagrama como PNG, SVG, GIF animado o MP4.' },
      ],
      faq: [
        { q: '¿Esta herramienta BPMN es gratis?', a: 'Sí. Funciona en el navegador y no necesita cuenta; sin ella, tus diagramas se quedan en tu dispositivo. Inicia sesión para guardarlos en tu cuenta y compartirlos.' },
        { q: '¿Qué elementos BPMN admite?', a: 'Pools, carriles, eventos de inicio, fin, temporizador y mensaje, tareas, subprocesos, compuertas exclusivas (XOR) y paralelas (AND), objetos de datos, flujos de secuencia y de mensaje. Cubre los elementos que usan la mayoría de diagramas de procesos; no ejecuta BPMN XML.' },
        { q: '¿Puedo escribir BPMN como código?', a: 'Sí. Cada diagrama es texto: `startevent`, `task`, `xor` y `lane` son palabras clave y las flechas son `a -> b`. El lienzo y el texto se sincronizan en ambos sentidos.' },
      ],
    },
  },
  {
    slug: 'swimlane-diagram',
    symbols: { nodes: ['start', 'process', 'decision', 'task', 'end'], groups: ['lane', 'pool'] },
    example: 'swimlane-support',
    templates: ['swimlane-onboarding', 'swimlane-support', 'workflow-expense', 'bpmn-order', 'bpmn-loan'],
    en: {
      metaTitle: 'Swimlane diagram maker: free, online and animated',
      metaDesc: 'Make swimlane diagrams online for free. Lanes stack as bands automatically, one per role or team, and Play shows each hand-off between them, step by step.',
      name: 'Swimlane diagrams',
      h1: 'Swimlane diagrams that show every hand-off',
      lead: 'One lane per role or team, steps in order, arrows where work changes hands. Write the lanes as text or draw them, and press Play to watch the work move from lane to lane.',
      whatH: 'What is a swimlane diagram?',
      whatP: [
        'A swimlane diagram is a flowchart split into lanes. Each lane belongs to one person, role, team or system, so you can read who does every step and where work passes from one to another.',
        'Hand-offs are where processes slow down or break. Lanes make them visible: every arrow that crosses a lane boundary is a hand-off, a wait or an email.',
      ],
      steps: [
        { title: 'Name the lanes', text: 'Write one `lane hr "HR" { … }` block per role. They stack as bands in the order you write them, all the same width.' },
        { title: 'Add the steps', text: 'Put start, step, decision and end shapes inside the lane of whoever does them, and connect them with arrows.' },
        { title: 'Play the hand-offs', text: 'A flow plays one real case through the lanes. Use it to explain the process to a new team member or to find the slow hand-offs.' },
      ],
      faq: [
        { q: 'Can lanes be vertical?', a: 'Yes. Set `direction TB` and the lanes become columns, with the process running top to bottom.' },
        { q: 'Swimlane or BPMN?', a: 'A swimlane diagram is any flowchart with lanes. BPMN adds a standard set of symbols (events, gateways, pools). draw-as-code supports both, in the same diagram if you like.' },
        { q: 'Is it free?', a: 'Yes, with no account. Export PNG, SVG, GIF or MP4.' },
      ],
    },
    es: {
      metaTitle: 'Crea diagramas de carriles (swimlane) gratis y animados',
      metaDesc: 'Crea diagramas de carriles (swimlane) online y gratis. Los carriles se apilan solos, uno por rol o equipo, y Reproducir muestra cada traspaso entre ellos.',
      name: 'Diagramas de carriles',
      h1: 'Diagramas de carriles que muestran cada traspaso',
      lead: 'Un carril por rol o equipo, los pasos en orden y flechas donde el trabajo cambia de manos. Escribe los carriles como texto o dibújalos y pulsa Reproducir para ver el trabajo pasar de carril en carril.',
      whatH: '¿Qué es un diagrama de carriles (swimlane)?',
      whatP: [
        'Un diagrama de carriles es un diagrama de flujo dividido en franjas. Cada carril pertenece a una persona, rol, equipo o sistema, así que se lee quién hace cada paso y dónde pasa el trabajo de uno a otro.',
        'Los traspasos son donde los procesos se atascan o fallan. Los carriles los hacen visibles: cada flecha que cruza de un carril a otro es un traspaso, una espera o un correo.',
      ],
      steps: [
        { title: 'Nombra los carriles', text: 'Escribe un bloque `lane rrhh "RR. HH." { … }` por rol. Se apilan como franjas en el orden en que los escribes, todos del mismo ancho.' },
        { title: 'Añade los pasos', text: 'Pon inicios, pasos, decisiones y finales dentro del carril de quien los hace y únelos con flechas.' },
        { title: 'Reproduce los traspasos', text: 'Un flujo recorre un caso real por los carriles. Úsalo para explicar el proceso a alguien nuevo o para encontrar los traspasos lentos.' },
      ],
      faq: [
        { q: '¿Los carriles pueden ser verticales?', a: 'Sí. Usa `direction TB` y los carriles pasan a ser columnas, con el proceso de arriba abajo.' },
        { q: '¿Carriles o BPMN?', a: 'Un diagrama de carriles es cualquier diagrama de flujo con franjas. BPMN añade un conjunto estándar de símbolos (eventos, compuertas, pools). draw-as-code admite ambos, incluso en el mismo diagrama.' },
        { q: '¿Es gratis?', a: 'Sí, sin cuenta. Exporta PNG, SVG, GIF o MP4.' },
      ],
    },
  },
  {
    slug: 'workflow-diagram',
    symbols: { nodes: ['start', 'process', 'decision', 'task', 'subprocess', 'timer', 'dataobject', 'end'], groups: ['lane'] },
    example: 'workflow-content',
    templates: ['workflow-content', 'workflow-expense', 'process-procure-to-pay', 'process-hiring', 'swimlane-onboarding'],
    en: {
      metaTitle: 'Workflow diagram and process map maker, free online',
      metaDesc: 'Create workflow diagrams and process maps online: steps, approvals, loops and documents. Free, no sign-up, and every path can be played as an animation.',
      name: 'Workflow diagrams and process maps',
      h1: 'Workflow diagrams and process maps you can play',
      lead: 'Approvals, reviews, rework loops and the documents they produce. Map the process once, then press Play to show each route through it: approved, sent back, escalated.',
      whatH: 'What is a workflow diagram?',
      whatP: [
        'A workflow diagram shows the steps a piece of work goes through, in order, with the decisions that send it one way or another. A process map is the same idea at the level of a whole business process, usually with the documents each step creates.',
        'Both answer the same questions: what happens next, who decides, where can it loop back, and what does it produce. They are the starting point for improving or automating a process.',
      ],
      steps: [
        { title: 'List the steps', text: 'Write each step verb first ("Submit receipt", "Check policy") as a `process` or `task`, and each question as a `decision`.' },
        { title: 'Add loops and documents', text: 'Arrows can go back to an earlier step for rework. `dataobject` shows the forms and records a step produces.' },
        { title: 'Play each route', text: 'One flow per route (straight through, rework, escalation). Captions explain why the work took that path.' },
      ],
      faq: [
        { q: 'Workflow diagram or flowchart?', a: 'A workflow diagram is a flowchart about work moving between steps and people. The same shapes work for both.' },
        { q: 'Can I show who does each step?', a: 'Yes: wrap the steps in lanes to get a swimlane workflow.' },
        { q: 'Can I export it?', a: 'As PNG, SVG, an animated GIF or MP4, or share a link that opens the diagram in the editor.' },
      ],
    },
    es: {
      metaTitle: 'Diagramas de flujo de trabajo y mapas de procesos gratis',
      metaDesc: 'Crea diagramas de flujo de trabajo y mapas de procesos online: pasos, aprobaciones, vueltas atrás y documentos. Gratis, sin registro y animables.',
      name: 'Flujos de trabajo y mapas de procesos',
      h1: 'Flujos de trabajo y mapas de procesos que puedes reproducir',
      lead: 'Aprobaciones, revisiones, correcciones y los documentos que generan. Mapea el proceso una vez y pulsa Reproducir para mostrar cada ruta: aprobado, devuelto, escalado.',
      whatH: '¿Qué es un diagrama de flujo de trabajo?',
      whatP: [
        'Un diagrama de flujo de trabajo muestra los pasos por los que pasa un trabajo, en orden, con las decisiones que lo mandan por un camino u otro. Un mapa de procesos es la misma idea para un proceso de negocio entero, normalmente con los documentos que crea cada paso.',
        'Ambos responden a lo mismo: qué pasa después, quién decide, dónde puede volver atrás y qué produce. Son el punto de partida para mejorar o automatizar un proceso.',
      ],
      steps: [
        { title: 'Enumera los pasos', text: 'Escribe cada paso empezando por el verbo («Enviar recibo», «Revisar política») como `process` o `task`, y cada pregunta como `decision`.' },
        { title: 'Añade vueltas y documentos', text: 'Las flechas pueden volver a un paso anterior para corregir. `dataobject` muestra los formularios y registros que produce un paso.' },
        { title: 'Reproduce cada ruta', text: 'Un flujo por ruta (directo, corrección, escalado). Los subtítulos explican por qué el trabajo tomó ese camino.' },
      ],
      faq: [
        { q: '¿Flujo de trabajo o diagrama de flujo?', a: 'Un diagrama de flujo de trabajo es un diagrama de flujo sobre trabajo que pasa entre pasos y personas. Las mismas formas sirven para ambos.' },
        { q: '¿Puedo mostrar quién hace cada paso?', a: 'Sí: envuelve los pasos en carriles para tener un flujo con carriles.' },
        { q: '¿Puedo exportarlo?', a: 'Como PNG, SVG, GIF animado o MP4, o comparte un enlace que abre el diagrama en el editor.' },
      ],
    },
  },
  {
    slug: 'flowchart',
    symbols: { nodes: ['start', 'process', 'decision', 'io', 'end'], groups: [] },
    example: 'flowchart-password-reset',
    templates: ['flowchart-password-reset', 'flowchart-wifi', 'uml-activity-checkout', 'workflow-content'],
    en: {
      metaTitle: 'Flowchart maker: free online flowcharts that animate',
      metaDesc: 'Make flowcharts online for free: start, steps, decisions, input and output. Draw or type them, then press Play to follow each branch with captions.',
      name: 'Flowcharts',
      h1: 'Flowcharts you can follow, branch by branch',
      lead: 'Start, steps, yes/no decisions, loops and the end. Draw a flowchart or type it in a few lines, then press Play: a dot follows each branch and a caption says why.',
      whatH: 'What is a flowchart?',
      whatP: [
        'A flowchart shows the steps of a process or an algorithm as shapes joined by arrows: ovals to start and end, rectangles for steps, diamonds for decisions and slanted boxes for input and output.',
        'Flowcharts are the quickest way to explain logic to someone else: a support script, a sign-up rule, a troubleshooting guide or the branches of a function.',
      ],
      steps: [
        { title: 'Write the steps', text: '`start`, `process`, `decision`, `io` and `end` are the keywords. Labels go in quotes.' },
        { title: 'Label the branches', text: 'Arrows out of a decision take a label: `exists -> send : yes`. Loops back to earlier steps are fine.' },
        { title: 'Play each branch', text: 'Add a flow per case and press Play to follow it. The layout keeps the order you wrote, so loops point back up.' },
      ],
      faq: [
        { q: 'Is the flowchart maker free?', a: 'Yes, no account needed, and it works on phones too.' },
        { q: 'Can I import a Mermaid flowchart?', a: 'Yes. Paste Mermaid `flowchart` code into the import dialog and it becomes an editable diagram.' },
        { q: 'Are there algorithm flowcharts?', a: 'Yes: the Algorithms templates show sorting, searching and graph algorithms step by step.' },
      ],
    },
    es: {
      metaTitle: 'Crea diagramas de flujo gratis online, con animación',
      metaDesc: 'Crea diagramas de flujo online y gratis: inicio, pasos, decisiones, entrada y salida. Dibújalos o escríbelos y pulsa Reproducir para seguir cada rama.',
      name: 'Diagramas de flujo',
      h1: 'Diagramas de flujo que se siguen rama a rama',
      lead: 'Inicio, pasos, decisiones sí/no, bucles y final. Dibuja un diagrama de flujo o escríbelo en unas líneas y pulsa Reproducir: un punto sigue cada rama y un subtítulo explica por qué.',
      whatH: '¿Qué es un diagrama de flujo?',
      whatP: [
        'Un diagrama de flujo muestra los pasos de un proceso o un algoritmo como formas unidas por flechas: óvalos para empezar y terminar, rectángulos para los pasos, rombos para las decisiones y cajas inclinadas para entrada y salida.',
        'Es la forma más rápida de explicar una lógica: un guion de soporte, una regla de registro, una guía de resolución de problemas o las ramas de una función.',
      ],
      steps: [
        { title: 'Escribe los pasos', text: '`start`, `process`, `decision`, `io` y `end` son las palabras clave. Las etiquetas van entre comillas.' },
        { title: 'Etiqueta las ramas', text: 'Las flechas que salen de una decisión llevan etiqueta: `existe -> enviar : sí`. Volver a pasos anteriores no es problema.' },
        { title: 'Reproduce cada rama', text: 'Añade un flujo por caso y pulsa Reproducir. El diseño respeta el orden en que escribiste, así que los bucles apuntan hacia arriba.' },
      ],
      faq: [
        { q: '¿Es gratis?', a: 'Sí, sin cuenta, y también funciona en el móvil.' },
        { q: '¿Puedo importar un diagrama de Mermaid?', a: 'Sí. Pega código `flowchart` de Mermaid en el diálogo de importación y se convierte en un diagrama editable.' },
        { q: '¿Hay diagramas de flujo de algoritmos?', a: 'Sí: las plantillas de Algoritmos muestran ordenación, búsqueda y grafos paso a paso.' },
      ],
    },
  },
  {
    slug: 'er-diagram',
    symbols: { nodes: ['entity', 'table'], groups: [] },
    example: 'erd-ecommerce',
    templates: ['erd-ecommerce', 'erd-university', 'datamodel-crm', 'datamodel-star', 'relational-library', 'relational-clinic'],
    en: {
      metaTitle: 'ER diagram tool: free entity relationship diagrams online',
      metaDesc: 'Draw entity relationship diagrams online for free: entities with fields, primary and foreign keys, 1:1, 1:N and N:M relationships. Type them as text or draw them.',
      name: 'ER diagrams',
      h1: 'Entity relationship diagrams, written in a few lines',
      lead: 'Entities with their fields, primary and foreign keys and the cardinality of every relationship. Type `entity customer { id PK }` or draw it, and play a flow to show how a real query or order moves through the tables.',
      whatH: 'What is an ER diagram?',
      whatP: [
        'An entity relationship diagram (ERD) shows the things a system stores (customers, orders, products) and how they relate. Each entity lists its attributes; lines between entities carry the cardinality: one-to-one, one-to-many or many-to-many.',
        'ERDs come before the database: they are how teams agree on the data model. Logical data models, relational models and star schemas for analytics are drawn the same way.',
      ],
      steps: [
        { title: 'Declare the entities', text: 'Write `entity order "Order" {` then one field per line (`order_id PK`, `customer_id FK`) and `}`. Flags PK, FK, UK and NN become badges.' },
        { title: 'Connect them', text: '`customer -> order : 1:N places`. The label shows the cardinality and the verb.' },
        { title: 'Explain it with a flow', text: 'A flow follows one business event through the entities, with captions that explain each relationship.' },
      ],
      faq: [
        { q: 'Is it free?', a: 'Yes. No account needed and no limit on entities. Sign in if you want to save diagrams to your account.' },
        { q: 'Does it use crow’s foot notation?', a: 'Cardinality is written on each connection (1:1, 1:N, N:M) rather than drawn with crow’s feet, so it reads the same at any size.' },
        { q: 'Can I add data types?', a: 'Yes: any text after the field name is shown, e.g. `price decimal(10,2) NN`. See the database schema page for full table definitions.' },
      ],
    },
    es: {
      metaTitle: 'Diagramas entidad-relación (ER) gratis online',
      metaDesc: 'Dibuja diagramas entidad-relación online y gratis: entidades con campos, claves primarias y foráneas, relaciones 1:1, 1:N y N:M. Escríbelos como texto o dibújalos.',
      name: 'Diagramas ER',
      h1: 'Diagramas entidad-relación, escritos en unas líneas',
      lead: 'Entidades con sus campos, claves primarias y foráneas y la cardinalidad de cada relación. Escribe `entity cliente { id PK }` o dibújalo, y reproduce un flujo para mostrar cómo recorre las tablas una consulta o un pedido real.',
      whatH: '¿Qué es un diagrama entidad-relación?',
      whatP: [
        'Un diagrama entidad-relación (ERD) muestra lo que guarda un sistema (clientes, pedidos, productos) y cómo se relaciona. Cada entidad lista sus atributos; las líneas entre entidades llevan la cardinalidad: uno a uno, uno a muchos o muchos a muchos.',
        'El ERD va antes que la base de datos: es como un equipo acuerda el modelo de datos. Los modelos lógicos, los modelos relacionales y los esquemas en estrella para analítica se dibujan igual.',
      ],
      steps: [
        { title: 'Declara las entidades', text: 'Escribe `entity pedido "Pedido" {`, luego un campo por línea (`pedido_id PK`, `cliente_id FK`) y `}`. Las marcas PK, FK, UK y NN se ven como insignias.' },
        { title: 'Relaciónalas', text: '`cliente -> pedido : 1:N realiza`. La etiqueta muestra la cardinalidad y el verbo.' },
        { title: 'Explícalo con un flujo', text: 'Un flujo sigue un evento de negocio por las entidades, con subtítulos que explican cada relación.' },
      ],
      faq: [
        { q: '¿Es gratis?', a: 'Sí. No necesitas cuenta y no hay límite de entidades. Inicia sesión si quieres guardar los diagramas en tu cuenta.' },
        { q: '¿Usa la notación pata de gallo?', a: 'La cardinalidad se escribe en cada conexión (1:1, 1:N, N:M) en vez de dibujarse con patas de gallo, así se lee igual a cualquier tamaño.' },
        { q: '¿Puedo añadir tipos de datos?', a: 'Sí: el texto tras el nombre del campo se muestra, p. ej. `precio decimal(10,2) NN`. Mira la página de esquemas de base de datos para tablas completas.' },
      ],
    },
  },
  {
    slug: 'database-schema',
    symbols: { nodes: ['table', 'database'], groups: [] },
    example: 'schema-blog',
    templates: ['schema-blog', 'schema-saas', 'relational-library', 'relational-clinic', 'datamodel-star', 'read-replica'],
    en: {
      metaTitle: 'Database schema diagram: draw tables, keys and relations',
      metaDesc: 'Draw database schema diagrams online for free: tables with column types, primary keys, foreign keys and join tables. PostgreSQL and MySQL style, as text or on a canvas.',
      name: 'Database schema diagrams',
      h1: 'Database schema diagrams with real column types',
      lead: 'Tables, column types, primary and foreign keys, join tables. Write the schema as text, see every relationship drawn, and play a query to show which tables it touches.',
      whatH: 'What is a database schema diagram?',
      whatP: [
        'A database schema diagram shows the tables of a database, their columns and types, and the foreign keys that link them. It is the map developers read before writing a query or a migration.',
        'Unlike a conceptual ERD, a schema diagram is physical: `varchar(255)`, `timestamptz`, `bigint`, unique and not-null constraints, and the join tables that implement many-to-many relationships.',
      ],
      steps: [
        { title: 'One block per table', text: '`table posts "posts" {` with one column per line: `author_id bigint FK`, `title text NN`. Close with `}`.' },
        { title: 'Draw the foreign keys', text: '`users -> posts : author_id`. Label each link with the column that holds the key.' },
        { title: 'Play a query', text: 'A flow walks through the joins of a real query, so new developers see why each table is there.' },
      ],
      faq: [
        { q: 'Can I import SQL?', a: 'Not yet: write tables in the short block syntax, or ask the AI assistant to draft the schema from a description.' },
        { q: 'Which databases does it fit?', a: 'Any relational database: PostgreSQL, MySQL, SQL Server, SQLite. Column types are free text.' },
        { q: 'How do I show a many-to-many relation?', a: 'With a join table that has two foreign keys, as in the blog template’s post_tags.' },
      ],
    },
    es: {
      metaTitle: 'Diagrama de esquema de base de datos: tablas y claves',
      metaDesc: 'Dibuja esquemas de base de datos online y gratis: tablas con tipos de columna, claves primarias y foráneas y tablas intermedias, como texto o en el lienzo.',
      name: 'Esquemas de base de datos',
      h1: 'Esquemas de base de datos con tipos de columna reales',
      lead: 'Tablas, tipos de columna, claves primarias y foráneas, tablas intermedias. Escribe el esquema como texto, ve cada relación dibujada y reproduce una consulta para mostrar qué tablas toca.',
      whatH: '¿Qué es un diagrama de esquema de base de datos?',
      whatP: [
        'Un diagrama de esquema muestra las tablas de una base de datos, sus columnas y tipos y las claves foráneas que las unen. Es el mapa que se lee antes de escribir una consulta o una migración.',
        'A diferencia de un ERD conceptual, un esquema es físico: `varchar(255)`, `timestamptz`, `bigint`, restricciones de unicidad y no nulo, y las tablas intermedias que implementan las relaciones muchos a muchos.',
      ],
      steps: [
        { title: 'Un bloque por tabla', text: '`table posts "posts" {` con una columna por línea: `author_id bigint FK`, `title text NN`. Cierra con `}`.' },
        { title: 'Dibuja las claves foráneas', text: '`users -> posts : author_id`. Etiqueta cada enlace con la columna que guarda la clave.' },
        { title: 'Reproduce una consulta', text: 'Un flujo recorre los joins de una consulta real, para que quien llega vea por qué está cada tabla.' },
      ],
      faq: [
        { q: '¿Puedo importar SQL?', a: 'Todavía no: escribe las tablas con la sintaxis de bloques o pide al asistente de IA un borrador del esquema a partir de una descripción.' },
        { q: '¿Para qué bases de datos sirve?', a: 'Para cualquier base relacional: PostgreSQL, MySQL, SQL Server, SQLite. Los tipos de columna son texto libre.' },
        { q: '¿Cómo muestro una relación muchos a muchos?', a: 'Con una tabla intermedia con dos claves foráneas, como post_tags en la plantilla del blog.' },
      ],
    },
  },
  {
    slug: 'data-flow-diagram',
    symbols: { nodes: ['extentity', 'process', 'datastore'], groups: [] },
    example: 'dfd-online-order',
    templates: ['dfd-online-order', 'dfd-payroll', 'cdc-search', 'video-pipeline'],
    en: {
      metaTitle: 'Data flow diagram (DFD) maker: free and online',
      metaDesc: 'Draw data flow diagrams online for free: external entities, processes, data stores and labelled data flows. Level 0 and level 1 DFDs, animated step by step.',
      name: 'Data flow diagrams',
      h1: 'Data flow diagrams where you can watch the data move',
      lead: 'External entities, numbered processes, data stores and arrows labelled with the data they carry. Press Play and the data travels along each flow, so the DFD explains itself.',
      whatH: 'What is a data flow diagram?',
      whatP: [
        'A data flow diagram (DFD) shows where data comes from, which processes transform it, where it is stored and where it goes. It does not show timing or who does the work, only the data.',
        'DFDs use four symbols: external entities (sources and sinks outside the system), processes, data stores and data flows. A level 0 DFD (context diagram) shows the system as one process; level 1 breaks it into its main processes.',
      ],
      steps: [
        { title: 'Place the outside world', text: '`extentity customer "Customer"` for every person or system outside the scope.' },
        { title: 'Add processes and stores', text: 'Number the processes (`process take "1.0 Take order"`) and the stores (`datastore orders "D1 Orders"`).' },
        { title: 'Label every flow', text: 'Each arrow says what data moves: `customer -> take : order details`. Play shows the data moving.' },
      ],
      faq: [
        { q: 'Gane-Sarson or Yourdon notation?', a: 'The symbols are simplified cards with distinct icons for entities, processes and stores, so the diagram reads well without knowing either notation.' },
        { q: 'Can I draw a context diagram?', a: 'Yes: one process in the middle and the external entities around it.' },
        { q: 'Is it free?', a: 'Yes, with PNG, SVG, GIF and MP4 export.' },
      ],
    },
    es: {
      metaTitle: 'Diagramas de flujo de datos (DFD) gratis online',
      metaDesc: 'Dibuja diagramas de flujo de datos online y gratis: entidades externas, procesos, almacenes y flujos etiquetados. DFD de nivel 0 y 1, animados paso a paso.',
      name: 'Diagramas de flujo de datos',
      h1: 'Diagramas de flujo de datos donde ves moverse los datos',
      lead: 'Entidades externas, procesos numerados, almacenes de datos y flechas con los datos que llevan. Pulsa Reproducir y los datos recorren cada flujo, así el DFD se explica solo.',
      whatH: '¿Qué es un diagrama de flujo de datos?',
      whatP: [
        'Un diagrama de flujo de datos (DFD) muestra de dónde vienen los datos, qué procesos los transforman, dónde se guardan y a dónde van. No muestra tiempos ni quién hace el trabajo, solo los datos.',
        'Los DFD usan cuatro símbolos: entidades externas (orígenes y destinos fuera del sistema), procesos, almacenes de datos y flujos de datos. Un DFD de nivel 0 (diagrama de contexto) muestra el sistema como un solo proceso; el nivel 1 lo divide en sus procesos principales.',
      ],
      steps: [
        { title: 'Sitúa el exterior', text: '`extentity cliente "Cliente"` para cada persona o sistema fuera del alcance.' },
        { title: 'Añade procesos y almacenes', text: 'Numera los procesos (`process tomar "1.0 Tomar pedido"`) y los almacenes (`datastore pedidos "D1 Pedidos"`).' },
        { title: 'Etiqueta cada flujo', text: 'Cada flecha dice qué datos se mueven: `cliente -> tomar : datos del pedido`. Reproducir muestra los datos moviéndose.' },
      ],
      faq: [
        { q: '¿Notación Gane-Sarson o Yourdon?', a: 'Los símbolos son tarjetas simplificadas con iconos distintos para entidades, procesos y almacenes, así el diagrama se entiende sin conocer ninguna de las dos.' },
        { q: '¿Puedo dibujar un diagrama de contexto?', a: 'Sí: un proceso en el centro y las entidades externas alrededor.' },
        { q: '¿Es gratis?', a: 'Sí, con exportación a PNG, SVG, GIF y MP4.' },
      ],
    },
  },
  {
    slug: 'uml-diagram',
    symbols: { nodes: ['actor', 'usecase', 'class', 'interface', 'state', 'start', 'decision', 'parallel'], groups: ['system'] },
    example: 'usecase-atm',
    templates: ['usecase-shop', 'usecase-atm', 'usecase-booking', 'uml-class-library', 'uml-activity-checkout', 'observer', 'strategy'],
    en: {
      metaTitle: 'UML diagram tool: use case, class and activity, free',
      metaDesc: 'Draw UML diagrams online for free: use case diagrams with actors, class diagrams with attributes and methods, activity and state diagrams. Animated, as text or on a canvas.',
      name: 'UML diagrams',
      h1: 'UML diagrams that show the system in motion',
      lead: 'Use case diagrams with actors and a system boundary, class diagrams with attributes and methods, activity diagrams with forks and joins. Write them as text or draw them, then play a scenario through them.',
      whatH: 'What is a UML diagram?',
      whatP: [
        'UML (Unified Modeling Language) is a family of diagrams for describing software. Use case diagrams show who uses a system and for what; class diagrams show the classes, their fields and methods and how they relate; activity diagrams show a workflow with decisions and parallel branches.',
        'You rarely need all of UML. A use case diagram to agree on scope, a class diagram for the core model and an activity diagram for a tricky flow cover most projects.',
      ],
      steps: [
        { title: 'Pick the diagram', text: 'Start from a use case, class or activity template, or from a blank diagram and the Use cases (UML) and Code sections.' },
        { title: 'Write it', text: '`actor customer`, `usecase checkout` inside `system shop { … }`; `class Book { isbn String }` for classes; `«include»` and `«extend»` as dashed arrows.' },
        { title: 'Play a scenario', text: 'A flow follows one actor through their use cases, or one method call through the classes.' },
      ],
      faq: [
        { q: 'Which UML diagrams are supported?', a: 'Use case, class, activity and state machine diagrams. Sequence diagrams can be imported from Mermaid and shown as animated flows.' },
        { q: 'Can I generate UML from code?', a: 'The AI assistant can draft a diagram from a description or a public GitHub repository; you then edit it.' },
        { q: 'Is it free?', a: 'Yes, with no account.' },
      ],
    },
    es: {
      metaTitle: 'Herramienta UML: casos de uso, clases y actividades gratis',
      metaDesc: 'Dibuja diagramas UML online y gratis: casos de uso con actores, diagramas de clases con atributos y métodos, de actividades y de estados. Animados, como texto o en el lienzo.',
      name: 'Diagramas UML',
      h1: 'Diagramas UML que muestran el sistema en movimiento',
      lead: 'Casos de uso con actores y límite del sistema, diagramas de clases con atributos y métodos, diagramas de actividades con bifurcaciones y uniones. Escríbelos o dibújalos y reproduce un escenario.',
      whatH: '¿Qué es un diagrama UML?',
      whatP: [
        'UML (Lenguaje Unificado de Modelado) es una familia de diagramas para describir software. Los casos de uso muestran quién usa un sistema y para qué; los diagramas de clases, las clases, sus campos y métodos y cómo se relacionan; los de actividades, un flujo con decisiones y ramas paralelas.',
        'Rara vez hace falta todo UML. Un diagrama de casos de uso para acordar el alcance, uno de clases para el modelo principal y uno de actividades para un flujo complicado cubren la mayoría de proyectos.',
      ],
      steps: [
        { title: 'Elige el diagrama', text: 'Empieza con una plantilla de casos de uso, clases o actividades, o en blanco con las secciones Casos de uso (UML) y Código.' },
        { title: 'Escríbelo', text: '`actor cliente`, `usecase pagar` dentro de `system tienda { … }`; `class Libro { isbn String }` para clases; `«include»` y `«extend»` como flechas discontinuas.' },
        { title: 'Reproduce un escenario', text: 'Un flujo sigue a un actor por sus casos de uso, o una llamada a un método por las clases.' },
      ],
      faq: [
        { q: '¿Qué diagramas UML admite?', a: 'Casos de uso, clases, actividades y máquinas de estados. Los diagramas de secuencia se pueden importar de Mermaid y se muestran como flujos animados.' },
        { q: '¿Puedo generar UML desde código?', a: 'El asistente de IA puede hacer un borrador a partir de una descripción o de un repositorio público de GitHub; luego lo editas.' },
        { q: '¿Es gratis?', a: 'Sí, sin cuenta.' },
      ],
    },
  },
  {
    slug: 'network-diagram',
    symbols: { nodes: ['internet', 'router', 'firewall', 'switch', 'wifi', 'vpn', 'workstation', 'server'], groups: ['subnet', 'zone'] },
    example: 'network-office',
    templates: ['network-office', 'network-datacenter', 'cloud-hybrid', 'cloud-aws-vpc'],
    en: {
      metaTitle: 'Network diagram tool: draw network diagrams online free',
      metaDesc: 'Draw network diagrams online for free: internet, routers, firewalls, switches, Wi-Fi, VPNs, servers and subnets. Play a packet through the network to explain it.',
      name: 'Network diagrams',
      h1: 'Network diagrams where packets actually travel',
      lead: 'Internet, routers, firewalls, switches, Wi-Fi access points, VPN tunnels, servers and subnets. Draw the network, then press Play to follow a packet from a laptop to the internet, or a remote worker through the VPN.',
      whatH: 'What is a network diagram?',
      whatP: [
        'A network diagram shows the devices of a network and how they connect: where the internet comes in, what filters traffic, how devices are wired or connected wirelessly and which subnet each one belongs to.',
        'Network diagrams are used to plan an office or a data center, to document what exists, and to troubleshoot: with the path drawn, it is clear where a packet can be blocked.',
      ],
      steps: [
        { title: 'Add the edge', text: '`internet`, `router`, `firewall` and `vpn` sit at the border of the network.' },
        { title: 'Group the inside', text: 'Wrap switches, access points, PCs and servers in `subnet lan "10.0.0.0/24" { … }` or a `zone` per rack.' },
        { title: 'Trace a packet', text: 'A flow follows one connection hop by hop, with a caption at every device: allowed, translated, tunnelled.' },
      ],
      faq: [
        { q: 'Is it a Visio alternative for network diagrams?', a: 'For logical network diagrams, yes: it is free and in the browser. It does not have vendor stencils for rack elevations.' },
        { q: 'Can I show cloud networks too?', a: 'Yes: VPCs, subnets, NAT and internet gateways are available; see the cloud architecture page.' },
        { q: 'Can I share it?', a: 'Export PNG, SVG, GIF or MP4, or share a link that opens the diagram.' },
      ],
    },
    es: {
      metaTitle: 'Diagramas de red: dibújalos online y gratis',
      metaDesc: 'Dibuja diagramas de red online y gratis: internet, routers, firewalls, switches, Wi-Fi, VPN, servidores y subredes. Reproduce un paquete por la red para explicarla.',
      name: 'Diagramas de red',
      h1: 'Diagramas de red por donde viajan los paquetes',
      lead: 'Internet, routers, firewalls, switches, puntos de acceso Wi-Fi, túneles VPN, servidores y subredes. Dibuja la red y pulsa Reproducir para seguir un paquete desde un portátil hasta internet, o a un teletrabajador por la VPN.',
      whatH: '¿Qué es un diagrama de red?',
      whatP: [
        'Un diagrama de red muestra los dispositivos de una red y cómo se conectan: por dónde entra internet, qué filtra el tráfico, cómo se cablean o conectan sin cables los equipos y a qué subred pertenece cada uno.',
        'Se usan para planificar una oficina o un centro de datos, documentar lo que existe y resolver problemas: con el camino dibujado se ve dónde se puede bloquear un paquete.',
      ],
      steps: [
        { title: 'Añade el borde', text: '`internet`, `router`, `firewall` y `vpn` están en la frontera de la red.' },
        { title: 'Agrupa el interior', text: 'Envuelve switches, puntos de acceso, PCs y servidores en `subnet lan "10.0.0.0/24" { … }` o una `zone` por rack.' },
        { title: 'Sigue un paquete', text: 'Un flujo sigue una conexión salto a salto, con un subtítulo en cada dispositivo: permitido, traducido, por el túnel.' },
      ],
      faq: [
        { q: '¿Es una alternativa a Visio para redes?', a: 'Para diagramas lógicos de red, sí: es gratis y en el navegador. No tiene plantillas de fabricantes para alzados de racks.' },
        { q: '¿Puedo mostrar redes en la nube?', a: 'Sí: hay VPC, subredes, NAT e internet gateways; mira la página de arquitectura en la nube.' },
        { q: '¿Puedo compartirlo?', a: 'Exporta PNG, SVG, GIF o MP4, o comparte un enlace que abre el diagrama.' },
      ],
    },
  },
  {
    slug: 'cloud-architecture-diagram',
    symbols: { nodes: ['loadbalancer', 'container', 'image', 'registry', 'volume', 'database', 'storage', 'function'], groups: ['region', 'vpc', 'subnet', 'cluster', 'host'] },
    example: 'cloud-aws-vpc',
    templates: ['cloud-aws-vpc', 'cloud-hybrid', 'docker-compose', 'docker-build-run', 'k8s-cluster', 'kubernetes', 'multi-region', 'cicd-monorepo', 'canary-release', 'gitflow'],
    en: {
      metaTitle: 'Cloud architecture diagram tool: AWS, Docker, Kubernetes',
      metaDesc: 'Draw cloud architecture diagrams online for free: AWS VPCs and subnets, Docker Compose stacks, Kubernetes clusters and CI/CD pipelines, animated request by request.',
      name: 'Cloud, Docker and Kubernetes diagrams',
      h1: 'Cloud, Docker and Kubernetes diagrams that come alive',
      lead: 'Regions, VPCs, public and private subnets, load balancers, containers, registries, volumes and clusters. Draw your infrastructure, then play a request, a deployment or a failover through it.',
      whatH: 'What is a cloud architecture diagram?',
      whatP: [
        'A cloud architecture diagram shows how an application runs in the cloud: the network boundaries (region, VPC, subnets), the compute (servers, containers, functions), the data stores, and how traffic gets in and out.',
        'Docker and Kubernetes diagrams zoom into the compute: which containers run on a host, what image they come from, which volumes keep their data, and how the control plane schedules pods onto nodes. Deployment pipelines show how a change reaches production.',
      ],
      steps: [
        { title: 'Draw the boundaries', text: 'Nest `region`, `vpc` and `subnet` blocks, or a `host` block for a Docker host and a `cluster` for Kubernetes.' },
        { title: 'Add the services', text: 'Load balancers, containers, images, registries, volumes, databases and storage, each with its own icon.' },
        { title: 'Play what happens', text: 'One flow for a user request, one for a deployment, one for a failure: each with captions at every hop.' },
      ],
      faq: [
        { q: 'Does it have AWS, Azure and GCP icons?', a: 'It uses neutral icons for each kind of service (load balancer, queue, bucket), so one diagram works for any cloud. Name the service in the label.' },
        { q: 'Can I draw a Docker Compose file?', a: 'Yes: one `host` with a container per service, volumes and the published ports. See the Docker Compose template.' },
        { q: 'Can I generate the diagram from my repository?', a: 'The AI assistant can read a public GitHub repository and draft the architecture for you to refine.' },
      ],
    },
    es: {
      metaTitle: 'Diagramas de arquitectura en la nube: AWS, Docker, Kubernetes',
      metaDesc: 'Dibuja arquitecturas en la nube online y gratis: VPC y subredes de AWS, stacks de Docker Compose, clústeres de Kubernetes y pipelines CI/CD, animados petición a petición.',
      name: 'Nube, Docker y Kubernetes',
      h1: 'Diagramas de nube, Docker y Kubernetes que cobran vida',
      lead: 'Regiones, VPC, subredes públicas y privadas, balanceadores, contenedores, registros, volúmenes y clústeres. Dibuja tu infraestructura y reproduce una petición, un despliegue o una conmutación por error.',
      whatH: '¿Qué es un diagrama de arquitectura en la nube?',
      whatP: [
        'Un diagrama de arquitectura en la nube muestra cómo corre una aplicación en la nube: los límites de red (región, VPC, subredes), el cómputo (servidores, contenedores, funciones), los datos y cómo entra y sale el tráfico.',
        'Los diagramas de Docker y Kubernetes se acercan al cómputo: qué contenedores corren en un host, de qué imagen salen, qué volúmenes guardan sus datos y cómo el plano de control reparte pods entre nodos. Los pipelines de despliegue muestran cómo llega un cambio a producción.',
      ],
      steps: [
        { title: 'Dibuja los límites', text: 'Anida bloques `region`, `vpc` y `subnet`, o un bloque `host` para un host de Docker y un `cluster` para Kubernetes.' },
        { title: 'Añade los servicios', text: 'Balanceadores, contenedores, imágenes, registros, volúmenes, bases de datos y almacenamiento, cada uno con su icono.' },
        { title: 'Reproduce lo que pasa', text: 'Un flujo para una petición, otro para un despliegue y otro para un fallo, con subtítulos en cada salto.' },
      ],
      faq: [
        { q: '¿Tiene iconos de AWS, Azure y GCP?', a: 'Usa iconos neutros por tipo de servicio (balanceador, cola, bucket), así un diagrama vale para cualquier nube. Pon el nombre del servicio en la etiqueta.' },
        { q: '¿Puedo dibujar un docker-compose?', a: 'Sí: un `host` con un contenedor por servicio, volúmenes y los puertos publicados. Mira la plantilla de Docker Compose.' },
        { q: '¿Puedo generar el diagrama desde mi repositorio?', a: 'El asistente de IA puede leer un repositorio público de GitHub y hacer un borrador de la arquitectura para que lo ajustes.' },
      ],
    },
  },
  {
    slug: 'software-architecture-diagram',
    symbols: { nodes: ['user', 'gateway', 'service', 'database', 'cache', 'queue', 'external'], groups: ['system', 'group'] },
    example: 'microservices',
    templates: ['microservices', 'three-tier', 'event-driven', 'cqrs', 'saga', 'url-shortener', 'chat'],
    en: {
      metaTitle: 'Software architecture diagram tool, animated and free',
      metaDesc: 'Draw software architecture diagrams online for free: services, gateways, databases, caches and queues. Press Play to watch requests and events move through the system.',
      name: 'Software architecture diagrams',
      h1: 'Software architecture diagrams you can watch run',
      lead: 'Clients, API gateways, services, databases, caches and queues. Draw the system or write it as code, then play a request, an event or a failure through it, with a caption at every hop.',
      whatH: 'What is a software architecture diagram?',
      whatP: [
        'A software architecture diagram shows the main parts of a system and how they talk to each other: who calls whom, which calls are synchronous, which go through a queue, and where data is stored.',
        'Static boxes and arrows hide the order of things. An animated flow shows it: the request reaches the gateway, the order service writes to the database, an event goes to the queue, the email worker picks it up.',
      ],
      steps: [
        { title: 'Add the parts', text: 'Drag shapes from the palette or write `service orders "Orders"`, `database db "Postgres"`, `queue q "Kafka"`.' },
        { title: 'Connect them', text: '`->` for a call, `~>` for an asynchronous message, `=>` for the important path.' },
        { title: 'Play the scenarios', text: 'One flow per request or event. Share the animation as a GIF or MP4 in docs and pull requests.' },
      ],
      faq: [
        { q: 'Is it a C4 model tool?', a: 'You can draw context and container views with systems, groups and services. There is no strict C4 notation enforced.' },
        { q: 'Can I import from Mermaid or draw.io?', a: 'Yes: Mermaid flowcharts and sequence diagrams and draw.io files can be imported.' },
        { q: 'Is it free?', a: 'Yes, and no account is needed. Sign in if you want to save diagrams to your account.' },
      ],
    },
    es: {
      metaTitle: 'Diagramas de arquitectura de software animados y gratis',
      metaDesc: 'Dibuja diagramas de arquitectura de software online y gratis: servicios, gateways, bases de datos, cachés y colas. Pulsa Reproducir para ver moverse peticiones y eventos.',
      name: 'Arquitectura de software',
      h1: 'Diagramas de arquitectura de software que puedes ver funcionar',
      lead: 'Clientes, API gateways, servicios, bases de datos, cachés y colas. Dibuja el sistema o escríbelo como código y reproduce una petición, un evento o un fallo, con un subtítulo en cada salto.',
      whatH: '¿Qué es un diagrama de arquitectura de software?',
      whatP: [
        'Un diagrama de arquitectura de software muestra las partes principales de un sistema y cómo se comunican: quién llama a quién, qué llamadas son síncronas, cuáles van por una cola y dónde se guardan los datos.',
        'Las cajas y flechas estáticas esconden el orden de las cosas. Un flujo animado lo muestra: la petición llega al gateway, el servicio de pedidos escribe en la base de datos, un evento va a la cola y el worker de correo lo recoge.',
      ],
      steps: [
        { title: 'Añade las piezas', text: 'Arrastra formas de la paleta o escribe `service pedidos "Pedidos"`, `database db "Postgres"`, `queue q "Kafka"`.' },
        { title: 'Conéctalas', text: '`->` para una llamada, `~>` para un mensaje asíncrono, `=>` para el camino importante.' },
        { title: 'Reproduce los escenarios', text: 'Un flujo por petición o evento. Comparte la animación como GIF o MP4 en documentación y pull requests.' },
      ],
      faq: [
        { q: '¿Sirve para el modelo C4?', a: 'Puedes dibujar vistas de contexto y contenedores con sistemas, grupos y servicios. No impone la notación C4 estricta.' },
        { q: '¿Puedo importar de Mermaid o draw.io?', a: 'Sí: se importan flowcharts y diagramas de secuencia de Mermaid y archivos de draw.io.' },
        { q: '¿Es gratis?', a: 'Sí, y no necesitas cuenta. Inicia sesión si quieres guardar los diagramas en tu cuenta.' },
      ],
    },
  },
  {
    slug: 'microservices-architecture-diagram',
    symbols: { nodes: ['browser', 'mobile', 'gateway', 'auth', 'service', 'database', 'topic', 'monitoring'], groups: ['cluster', 'namespace'] },
    example: 'microservices',
    templates: ['microservices', 'saga', 'outbox', 'circuit-breaker', 'cqrs', 'kubernetes'],
    en: {
      metaTitle: 'Microservices architecture diagram, animated and free',
      metaDesc: 'Draw a microservices architecture diagram online: API gateway, services with their own databases and an event bus. Play each request and event to show how they talk.',
      name: 'Microservices diagrams',
      h1: 'Microservices architecture diagrams that show every call',
      lead: 'An API gateway, services that own their data, an event bus between them. Draw it or write it as code, then play a checkout or a failed payment through it and watch each hop.',
      whatH: 'What does a microservices diagram show?',
      whatP: [
        'A microservices architecture diagram shows the services a product is split into, the data each one owns, and how they reach each other: synchronous calls through a gateway, or events through a broker such as Kafka or RabbitMQ.',
        'The hard part of microservices is the conversation between services, not the boxes. Which call waits for an answer? Which event is fire-and-forget? What happens when payments is down? A flow played step by step answers those questions better than a static picture.',
      ],
      steps: [
        { title: 'Add the entry points', text: 'Clients and the gateway: `browser web "Web App"`, `gateway gw "API Gateway"`, `auth idp "Auth"`.' },
        { title: 'Give each service its own store', text: '`service orders "Orders"` with `database ordersdb "Orders DB"`. Group them with `cluster k8s "Kubernetes" { ... }`.' },
        { title: 'Show calls and events', text: '`gw -> orders` for a request, `orders ~> bus` for an event. Add one flow per scenario, and use `&` for steps that happen at the same time.' },
      ],
      faq: [
        { q: 'Can I show the saga or outbox pattern?', a: 'Yes. There are ready-made saga, outbox and circuit breaker templates; each one plays the happy path and the failure path.' },
        { q: 'How do I show services working in parallel?', a: 'In a flow, start a step with `&` so it leaves at the same time as the previous one, and add `delay=0.5s` when one call starts a bit later.' },
        { q: 'Can I export it for docs?', a: 'Yes: PNG and SVG for documents, an animated GIF or MP4 for pull requests and slides, or a share link that opens the live diagram.' },
      ],
    },
    es: {
      metaTitle: 'Diagrama de arquitectura de microservicios animado y gratis',
      metaDesc: 'Dibuja un diagrama de arquitectura de microservicios online: API gateway, servicios con su propia base de datos y bus de eventos. Reproduce cada petición y evento.',
      name: 'Diagramas de microservicios',
      h1: 'Diagramas de microservicios que muestran cada llamada',
      lead: 'Un API gateway, servicios dueños de sus datos y un bus de eventos entre ellos. Dibújalo o escríbelo como código y reproduce un pago o un pago fallido para ver cada salto.',
      whatH: '¿Qué muestra un diagrama de microservicios?',
      whatP: [
        'Un diagrama de arquitectura de microservicios muestra los servicios en los que se divide un producto, los datos de los que es dueño cada uno y cómo se comunican: llamadas síncronas a través de un gateway o eventos a través de un broker como Kafka o RabbitMQ.',
        'Lo difícil de los microservicios es la conversación entre servicios, no las cajas. ¿Qué llamada espera respuesta? ¿Qué evento se envía y se olvida? ¿Qué pasa si pagos está caído? Un flujo reproducido paso a paso lo responde mejor que una imagen estática.',
      ],
      steps: [
        { title: 'Añade los puntos de entrada', text: 'Clientes y gateway: `browser web "Web"`, `gateway gw "API Gateway"`, `auth idp "Auth"`.' },
        { title: 'Dale a cada servicio su almacén', text: '`service pedidos "Pedidos"` con `database pedidosdb "BD de pedidos"`. Agrúpalos con `cluster k8s "Kubernetes" { ... }`.' },
        { title: 'Muestra llamadas y eventos', text: '`gw -> pedidos` para una petición, `pedidos ~> bus` para un evento. Un flujo por escenario, y `&` para pasos que ocurren a la vez.' },
      ],
      faq: [
        { q: '¿Puedo mostrar el patrón saga u outbox?', a: 'Sí. Hay plantillas de saga, outbox y circuit breaker; cada una reproduce el camino feliz y el camino con fallo.' },
        { q: '¿Cómo muestro servicios trabajando en paralelo?', a: 'En un flujo, empieza un paso con `&` para que salga a la vez que el anterior, y añade `delay=0.5s` cuando una llamada empieza un poco después.' },
        { q: '¿Puedo exportarlo para documentación?', a: 'Sí: PNG y SVG para documentos, GIF animado o MP4 para pull requests y presentaciones, o un enlace que abre el diagrama en vivo.' },
      ],
    },
  },
  {
    slug: 'event-driven-architecture-diagram',
    symbols: { nodes: ['service', 'topic', 'queue', 'worker', 'database', 'storage', 'search'], groups: ['cluster'] },
    example: 'event-driven',
    templates: ['event-driven', 'cdc-search', 'outbox', 'cqrs', 'video-pipeline', 'serverless'],
    en: {
      metaTitle: 'Event-driven architecture diagram (Kafka), animated',
      metaDesc: 'Draw event-driven architecture diagrams online: producers, Kafka topics, queues and consumer groups. Play the events and watch them fan out to every consumer.',
      name: 'Event-driven diagrams',
      h1: 'Event-driven architecture diagrams with moving events',
      lead: 'Producers publish, a topic keeps the log, consumers fan out. Draw your Kafka, RabbitMQ or SQS pipeline and play one event through it to show who reacts, in what order, and at the same time.',
      whatH: 'What is an event-driven architecture diagram?',
      whatP: [
        'An event-driven architecture diagram shows the services that publish events, the topics or queues that carry them, and the consumers that react. Unlike a request diagram, nobody waits for an answer: one event can trigger several independent reactions.',
        'That fan-out is what static diagrams hide. With an animated flow, one event leaves the producer, lands in the topic and then reaches the enricher, the indexer and the archiver at the same time, each writing to its own store.',
      ],
      steps: [
        { title: 'Add producers and the broker', text: '`service ingest "Ingest API"` and `topic kafka "Kafka: events"`. Use `queue` for work queues such as SQS or RabbitMQ.' },
        { title: 'Add consumers', text: 'Group them with `cluster consumers "Consumer group" { worker enrich "Enricher" ... }` and connect with `~>` for asynchronous delivery.' },
        { title: 'Play the fan-out', text: 'Write `kafka -> enrich, indexer, archiver "consume"` in a flow: one step sends a packet to every consumer at once.' },
      ],
      faq: [
        { q: 'What is the difference between a topic and a queue here?', a: 'A `topic` is a log many consumer groups read at their own pace (Kafka, Pub/Sub). A `queue` hands each message to one worker (SQS, RabbitMQ work queues).' },
        { q: 'Can I show change data capture?', a: 'Yes: the CDC template streams database changes through Kafka into a search index.' },
        { q: 'Does it work for serverless events?', a: 'Yes: use `function` nodes for Lambda or Cloud Functions and `queue` or `topic` for the triggers.' },
      ],
    },
    es: {
      metaTitle: 'Diagrama de arquitectura orientada a eventos (Kafka)',
      metaDesc: 'Dibuja diagramas de arquitectura orientada a eventos online: productores, topics de Kafka, colas y grupos de consumidores. Reproduce los eventos y mira cómo se reparten.',
      name: 'Arquitectura orientada a eventos',
      h1: 'Diagramas de arquitectura orientada a eventos con eventos en movimiento',
      lead: 'Los productores publican, un topic guarda el registro, los consumidores se reparten el trabajo. Dibuja tu pipeline de Kafka, RabbitMQ o SQS y reproduce un evento para ver quién reacciona, en qué orden y a la vez.',
      whatH: '¿Qué es un diagrama de arquitectura orientada a eventos?',
      whatP: [
        'Un diagrama de arquitectura orientada a eventos muestra los servicios que publican eventos, los topics o colas que los transportan y los consumidores que reaccionan. A diferencia de una petición, nadie espera respuesta: un evento puede disparar varias reacciones independientes.',
        'Ese reparto es lo que esconden los diagramas estáticos. Con un flujo animado, un evento sale del productor, llega al topic y después alcanza a la vez al enriquecedor, al indexador y al archivador, cada uno escribiendo en su almacén.',
      ],
      steps: [
        { title: 'Añade productores y broker', text: '`service ingesta "API de ingesta"` y `topic kafka "Kafka: eventos"`. Usa `queue` para colas de trabajo como SQS o RabbitMQ.' },
        { title: 'Añade consumidores', text: 'Agrúpalos con `cluster consumidores "Grupo de consumidores" { worker enriquecer "Enriquecedor" ... }` y conéctalos con `~>` para entrega asíncrona.' },
        { title: 'Reproduce el reparto', text: 'Escribe `kafka -> enriquecer, indexar, archivar "consume"` en un flujo: un solo paso envía un paquete a cada consumidor a la vez.' },
      ],
      faq: [
        { q: '¿Qué diferencia hay entre topic y cola aquí?', a: 'Un `topic` es un registro que varios grupos de consumidores leen a su ritmo (Kafka, Pub/Sub). Una `queue` entrega cada mensaje a un solo worker (SQS, colas de trabajo de RabbitMQ).' },
        { q: '¿Puedo mostrar change data capture?', a: 'Sí: la plantilla de CDC lleva los cambios de la base de datos por Kafka hasta un índice de búsqueda.' },
        { q: '¿Sirve para eventos serverless?', a: 'Sí: usa nodos `function` para Lambda o Cloud Functions y `queue` o `topic` para los disparadores.' },
      ],
    },
  },
  {
    slug: 'system-design-diagram',
    symbols: { nodes: ['browser', 'loadbalancer', 'service', 'cache', 'database', 'nosql', 'topic', 'cdn'], groups: ['region'] },
    example: 'url-shortener',
    templates: ['url-shortener', 'chat', 'video-pipeline', 'cache-aside', 'sharding', 'read-replica', 'multi-region'],
    en: {
      metaTitle: 'System design diagram tool for interviews and docs',
      metaDesc: 'Draw system design diagrams online for free: load balancers, caches, shards and replicas. Animate the read and write paths to explain your design, step by step.',
      name: 'System design diagrams',
      h1: 'System design diagrams you can walk through',
      lead: 'URL shortener, chat, video pipeline: draw the components, then play the write path and the read path with a caption at every hop. Ready for an interview, a design review or a study note.',
      whatH: 'What is a system design diagram?',
      whatP: [
        'A system design diagram is the high-level sketch of how a product works at scale: clients, load balancers, services, caches, databases, queues and how data moves between them. It is the core of system design interviews and of design documents.',
        'In an interview you explain it out loud, one request at a time. Here each explanation becomes a flow: "the client posts the URL, the service takes a pre-generated key, stores it, and returns the short link". The animation carries your narrative.',
      ],
      steps: [
        { title: 'Sketch the components', text: 'Start from a template (URL shortener, chat, video pipeline) or write `loadbalancer lb`, `service api`, `cache hot`, `nosql kv`.' },
        { title: 'Separate read and write paths', text: 'Make one flow for writes and one for reads. Show cache misses with a reply step: `redirect <- hot "miss"`.' },
        { title: 'Add the scaling story', text: 'Show sharding, read replicas or a second region with the scaling templates, and export a GIF for your notes.' },
      ],
      faq: [
        { q: 'Is this good for system design interview practice?', a: 'Yes. Templates such as URL shortener, chat and video pipeline include the classic components, and the flows help you rehearse explaining the request path.' },
        { q: 'Can I use it in a remote interview?', a: 'It runs in the browser with no account, so you can share your screen or send a link that opens the diagram.' },
        { q: 'Can I write the design as code?', a: 'Yes. Every diagram is plain text you can paste into notes, a gist or a pull request, and load again later.' },
      ],
    },
    es: {
      metaTitle: 'Diagramas de diseño de sistemas para entrevistas',
      metaDesc: 'Dibuja diagramas de diseño de sistemas online y gratis: balanceadores, cachés, shards y réplicas. Anima los caminos de lectura y escritura para explicar tu diseño.',
      name: 'Diseño de sistemas',
      h1: 'Diagramas de diseño de sistemas que puedes recorrer',
      lead: 'Acortador de URLs, chat, pipeline de vídeo: dibuja los componentes y reproduce el camino de escritura y el de lectura con un subtítulo en cada salto. Listo para una entrevista, una revisión de diseño o tus apuntes.',
      whatH: '¿Qué es un diagrama de diseño de sistemas?',
      whatP: [
        'Un diagrama de diseño de sistemas es el boceto de alto nivel de cómo funciona un producto a escala: clientes, balanceadores, servicios, cachés, bases de datos, colas y cómo se mueven los datos entre ellos. Es el centro de las entrevistas de system design y de los documentos de diseño.',
        'En una entrevista lo explicas en voz alta, una petición cada vez. Aquí cada explicación se convierte en un flujo: "el cliente envía la URL, el servicio toma una clave pregenerada, la guarda y devuelve el enlace corto". La animación acompaña tu relato.',
      ],
      steps: [
        { title: 'Dibuja los componentes', text: 'Parte de una plantilla (acortador de URLs, chat, pipeline de vídeo) o escribe `loadbalancer lb`, `service api`, `cache hot`, `nosql kv`.' },
        { title: 'Separa lectura y escritura', text: 'Un flujo para escrituras y otro para lecturas. Muestra un fallo de caché con un paso de respuesta: `redirect <- hot "miss"`.' },
        { title: 'Cuenta cómo escala', text: 'Muestra sharding, réplicas de lectura o una segunda región con las plantillas de escalado y exporta un GIF para tus apuntes.' },
      ],
      faq: [
        { q: '¿Sirve para practicar entrevistas de system design?', a: 'Sí. Plantillas como acortador de URLs, chat y pipeline de vídeo incluyen los componentes clásicos, y los flujos te ayudan a ensayar la explicación del recorrido de una petición.' },
        { q: '¿Puedo usarlo en una entrevista remota?', a: 'Funciona en el navegador sin cuenta, así que puedes compartir pantalla o enviar un enlace que abre el diagrama.' },
        { q: '¿Puedo escribir el diseño como código?', a: 'Sí. Cada diagrama es texto plano que puedes pegar en notas, un gist o un pull request, y volver a cargar después.' },
      ],
    },
  },
];

/** Shared labels of the diagram type pages and the /diagrams hub. */
export const DT_UI: Record<Locale, {
  home: string; hub: string; hubTitle: string; hubDesc: string; hubH1: string; hubLead: string;
  cta: string; ctaExample: string; live: string; codeLabel: string;
  exampleH: string; exampleP: string; symbolsH: string; symbolsP: string; symbolCols: [string, string, string];
  stepsH: string; templatesH: string; faqH: string; otherH: string; endH: string; endP: string; container: string;
}> = {
  en: {
    home: 'Home',
    hub: 'Diagram types',
    hubTitle: 'Diagram types: BPMN, ERD, UML, flowchart, network and more',
    hubDesc: 'Every kind of diagram you can draw and animate for free with draw-as-code: BPMN, swimlane, workflow, flowchart, ER, database schema, DFD, UML, network and cloud.',
    hubH1: 'Every diagram type, animated',
    hubLead: 'Pick the kind of diagram you need. Each one has its symbols, a live example and ready-made templates, and every diagram can be played step by step.',
    cta: 'Start drawing, free',
    ctaExample: 'Open this example',
    live: 'Live',
    codeLabel: 'The code',
    exampleH: 'A live example',
    exampleP: 'This diagram is drawn from the code below. Press Play in the editor to walk through every flow, or open it and change it.',
    symbolsH: 'Symbols and keywords',
    symbolsP: 'Drag these from the shape palette, or type the keyword in the code panel.',
    symbolCols: ['Symbol', 'Keyword', 'What it means'],
    stepsH: 'How to make one',
    templatesH: 'Templates to start from',
    faqH: 'Questions',
    otherH: 'Other diagram types',
    endH: 'Draw yours now',
    endP: 'Free, in your browser, no account. Export PNG, SVG, an animated GIF or MP4.',
    container: 'container',
  },
  es: {
    home: 'Inicio',
    hub: 'Tipos de diagrama',
    hubTitle: 'Tipos de diagrama: BPMN, ER, UML, flujo, red y más',
    hubDesc: 'Todos los tipos de diagrama que puedes dibujar y animar gratis con draw-as-code: BPMN, carriles, flujos de trabajo, diagramas de flujo, ER, esquemas, DFD, UML, red y nube.',
    hubH1: 'Todos los tipos de diagrama, animados',
    hubLead: 'Elige el tipo de diagrama que necesitas. Cada uno tiene sus símbolos, un ejemplo en vivo y plantillas listas, y todos se pueden reproducir paso a paso.',
    cta: 'Empieza a dibujar gratis',
    ctaExample: 'Abrir este ejemplo',
    live: 'En vivo',
    codeLabel: 'El código',
    exampleH: 'Un ejemplo en vivo',
    exampleP: 'Este diagrama sale del código de abajo. Pulsa Reproducir en el editor para recorrer cada flujo, o ábrelo y cámbialo.',
    symbolsH: 'Símbolos y palabras clave',
    symbolsP: 'Arrástralos desde la paleta de formas o escribe la palabra clave en el panel de código.',
    symbolCols: ['Símbolo', 'Palabra clave', 'Qué significa'],
    stepsH: 'Cómo crear uno',
    templatesH: 'Plantillas para empezar',
    faqH: 'Preguntas',
    otherH: 'Otros tipos de diagrama',
    endH: 'Dibuja el tuyo ahora',
    endP: 'Gratis, en el navegador, sin cuenta. Exporta PNG, SVG, GIF animado o MP4.',
    container: 'contenedor',
  },
};
