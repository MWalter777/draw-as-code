import type { Category } from './types';

/**
 * Topic clusters. A topic page is only indexable once it lists at least two published
 * articles (see TOPIC_MIN_ARTICLES); before that it is served with noindex so it never becomes
 * a thin page in search results.
 */
export const CATEGORIES: Category[] = [
  {
    slug: 'distributed-systems',
    es: {
      name: 'Sistemas distribuidos',
      seoTitle: 'Sistemas distribuidos explicados con diagramas animados',
      description: 'Aprende cómo funcionan los sistemas distribuidos: servicios, brokers de mensajes, replicación y gestión de fallos, paso a paso y con diagramas animados.',
      intro: [
        'Un sistema distribuido es un conjunto de programas que se ejecutan en máquinas distintas y cooperan a través de la red para parecer una sola aplicación. Casi cualquier producto con más de un puñado de usuarios lo es: un front-end web, unos cuantos servicios, una base de datos con réplicas, una caché y una cola ya son cinco piezas en red que pueden fallar por separado.',
        'Lo difícil de los sistemas distribuidos no es el número de cajas, sino lo que ocurre entre ellas. Los mensajes se retrasan, se duplican o se pierden; las máquinas se reinician a mitad de una petición; los relojes no coinciden. Las guías de este tema explican las piezas que se usan para convivir con esos hechos, y todas incluyen diagramas que puedes reproducir paso a paso.',
      ],
      concepts: [
        'Llamadas síncronas frente a mensajes asíncronos',
        'Particionar los datos para crecer más allá de una máquina',
        'Replicación, líderes y seguidores',
        'Garantías de entrega: como máximo una vez, al menos una vez, efectivamente una vez',
        'Consistencia entre servicios sin transacciones distribuidas',
      ],
    },
    name: 'Distributed systems',
    seoTitle: 'Distributed systems explained, with animated diagrams',
    description: 'Learn how distributed systems work: services, message brokers, replication and failure handling, explained step by step with animated architecture diagrams.',
    intro: [
      'A distributed system is a set of programs running on different machines that cooperate over a network to look like one application. Almost every product with more than a handful of users is one: a web front end, a few services, a database with replicas, a cache and a queue are already five networked parts that can fail independently.',
      'What makes distributed systems hard is not the number of boxes but what happens between them. Messages are delayed, duplicated or lost; machines restart in the middle of a request; clocks disagree. The articles in this topic explain the building blocks people use to live with those facts, and every one comes with diagrams you can play step by step.',
    ],
    concepts: [
      'Synchronous calls versus asynchronous messages',
      'Partitioning data so it can grow beyond one machine',
      'Replication, leaders and followers',
      'Delivery guarantees: at most once, at least once, effectively once',
      'Consistency across services without distributed transactions',
    ],
  },
  {
    slug: 'message-brokers',
    es: {
      name: 'Brokers de mensajes y streaming',
      seoTitle: 'Brokers de mensajes y streaming de eventos, explicados',
      description: 'Cómo funcionan los brokers de mensajes y las plataformas de streaming como Kafka: topics, colas, particiones, grupos de consumidores y garantías de entrega.',
      intro: [
        'Un broker de mensajes se sitúa entre los programas que producen datos y los que los usan, de modo que ninguno necesita conocer al otro ni estar en línea al mismo tiempo. Algunos brokers funcionan como colas que entregan cada mensaje a un solo trabajador; otros, como Apache Kafka, guardan un registro ordenado de eventos que muchos consumidores independientes leen a su ritmo.',
        'Elegir y usar bien un broker depende de unas pocas ideas fáciles de malinterpretar: qué orden se garantiza de verdad, qué pasa cuando un consumidor cae a mitad del trabajo y cómo se reparte el trabajo entre consumidores. Estas guías las explican con diagramas en los que se ve moverse cada mensaje.',
      ],
      concepts: [
        'Colas frente a logs (streams)',
        'Productores, consumidores y grupos de consumidores',
        'Particiones, claves y orden',
        'Offsets, retención y relectura',
        'Semántica de entrega y consumidores idempotentes',
      ],
    },
    name: 'Message brokers and streaming',
    seoTitle: 'Message brokers and event streaming explained',
    description: 'How message brokers and event streaming platforms such as Kafka work: topics, queues, partitions, consumer groups and delivery guarantees, with animated diagrams.',
    intro: [
      'A message broker sits between the programs that produce data and the programs that use it, so neither has to know about the other or be online at the same time. Some brokers behave like queues that hand each message to one worker; others, like Apache Kafka, keep an ordered log of events that many independent consumers read at their own pace.',
      'Choosing and using a broker well depends on a few ideas that are easy to get wrong: what ordering is really guaranteed, what happens when a consumer crashes halfway, and how work is shared between consumers. These articles explain them with diagrams that show each message moving.',
    ],
    concepts: [
      'Queues versus logs (streams)',
      'Producers, consumers and consumer groups',
      'Partitions, keys and ordering',
      'Offsets, retention and replay',
      'Delivery semantics and idempotent consumers',
    ],
  },
  {
    slug: 'microservices',
    es: {
      name: 'Microservicios',
      seoTitle: 'Microservicios explicados: arquitectura y patrones',
      description: 'Aprende la arquitectura de microservicios: límites de servicio, API gateway, comunicación síncrona y asíncrona, propiedad de los datos y patrones de fiabilidad.',
      intro: [
        'Los microservicios dividen una aplicación en servicios pequeños que se desarrollan, despliegan y escalan por separado, cada uno dueño de sus datos. Cambian la sencillez de un único desplegable por autonomía de los equipos y escalado independiente, y solo compensan cuando ese intercambio merece la pena.',
        'Las guías de este tema explican cómo encajan las piezas: cómo entran las peticiones por un gateway, cómo se llaman los servicios o intercambian eventos, cómo se mantienen coherentes los datos sin una base de datos compartida y qué fallos aparecen cuando una llamada a función se convierte en una llamada por red.',
      ],
      concepts: [
        'Límites de servicio y propiedad de los datos',
        'API gateway y descubrimiento de servicios',
        'Comunicación síncrona (HTTP, gRPC) y asíncrona (eventos)',
        'Sagas y transactional outbox',
        'Timeouts, reintentos y circuit breakers',
      ],
    },
    name: 'Microservices',
    seoTitle: 'Microservices explained: architecture and patterns',
    description: 'Learn microservices architecture: service boundaries, API gateways, sync and async communication, data ownership and the patterns that keep it reliable.',
    intro: [
      'Microservices split one application into small services that are developed, deployed and scaled independently, each owning its own data. The approach trades the simplicity of a single deployable for team autonomy and independent scaling, and it only pays off when that trade is worth it.',
      'The articles in this topic explain how the pieces fit together: how requests enter through a gateway, how services call each other or exchange events, how data stays consistent without a shared database, and which failure modes appear once a function call becomes a network call.',
    ],
    concepts: [
      'Service boundaries and data ownership',
      'API gateway and service discovery',
      'Synchronous (HTTP, gRPC) and asynchronous (events) communication',
      'Sagas and the transactional outbox',
      'Timeouts, retries and circuit breakers',
    ],
  },
];

export const TOPIC_MIN_ARTICLES = 2;
