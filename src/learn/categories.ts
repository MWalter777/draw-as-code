import type { Category } from './types';

/**
 * Topic clusters. A topic page is only indexable once it lists at least two published
 * articles (see TOPIC_MIN_ARTICLES); before that it is served with noindex so it never becomes
 * a thin page in search results.
 */
export const CATEGORIES: Category[] = [
  {
    slug: 'distributed-systems',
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
