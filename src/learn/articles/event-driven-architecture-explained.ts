import type { Article } from '../types';

export const eventDrivenExplained: Article = {
  slug: 'event-driven-architecture-explained',
  status: 'published',
  title: 'Event-driven architecture explained: events, message brokers and distributed systems',
  seoTitle: 'Event-driven architecture explained, with diagrams',
  description: 'What event-driven architecture is: events vs commands, pub/sub, queues vs logs, event sourcing, CQRS, delivery guarantees and trade-offs, with animated diagrams.',
  summary: 'How systems built around events work, which broker topology fits which job, and the patterns (and pitfalls) that come with asynchronous communication.',
  category: 'distributed-systems',
  alsoIn: ['message-brokers', 'microservices'],
  tags: ['event-driven architecture', 'pub/sub', 'message broker', 'event sourcing', 'cqrs'],
  difficulty: 'intermediate',
  published: '2026-12-07',
  updated: '2026-12-07',
  keywords: {
    primary: 'event driven architecture explained',
    secondary: ['event driven architecture example', 'event vs command', 'publish subscribe pattern', 'event sourcing vs event driven', 'event streaming architecture'],
    intent: 'Informational: a developer wants to understand what "event-driven" means in practice, which patterns it includes and when it is worth the complexity.',
  },
  sections: [
    {
      id: 'what-is-eda',
      title: 'What event-driven architecture is',
      blocks: [
        { type: 'p', text: "In an **event-driven architecture (EDA)**, components communicate by producing and reacting to **events**: records of something that happened, such as `OrderPlaced`, `PaymentFailed` or `TemperatureMeasured`. A producer publishes an event without knowing who will consume it; consumers subscribe to the events they care about and react on their own schedule. A **broker** (or event router) sits in the middle and delivers events from producers to consumers." },
        { type: 'p', text: "The problem it solves is coupling. When a service has to call every interested party directly, adding a new reaction to an order means changing the order service, and the order service becomes as slow and as fragile as the slowest of its callees. With events, the order service states a fact once; billing, shipping, analytics and next year's fraud model subscribe independently." },
        { type: 'p', text: "Event-driven is not a single pattern. The term covers several quite different ideas, and many design discussions go wrong because people mean different ones. This article separates them: event notification, event-carried state transfer, event sourcing and CQRS, plus the two main broker models (queues and logs)." },
        { type: 'h3', text: 'Good fits' },
        { type: 'list', items: [
          'Several independent reactions to the same business fact.',
          'Workloads with spikes, where a buffer smooths the load for slower consumers.',
          'Integration between teams or systems that should not depend on each other\'s availability.',
          'Streams of measurements or activity: IoT, clickstreams, logs, change data capture.',
        ] },
        { type: 'h3', text: 'Poor fits' },
        { type: 'list', items: [
          'Simple CRUD applications where one service owns everything.',
          'Interactions where the caller needs an immediate answer and cannot proceed without it.',
          'Workflows that must be strictly consistent at every moment across components.',
        ] },
      ],
    },
    {
      id: 'events-and-commands',
      title: 'Events, commands and messages',
      blocks: [
        { type: 'p', text: "All of these travel as messages, but their meaning differs, and the difference shapes the design." },
        { type: 'table', caption: 'Events and commands', head: ['', 'Event', 'Command'], rows: [
          ['Meaning', 'Something happened (past tense): `OrderPlaced`', 'Please do something (imperative): `ChargeCard`'],
          ['Receivers', 'Zero, one or many; unknown to the producer', 'Exactly one intended handler'],
          ['Can it be rejected?', 'No: it is a fact', 'Yes: the handler may refuse or fail'],
          ['Owned by', 'The producer defines the event schema', 'The receiver defines the commands it accepts'],
          ['Typical channel', 'Topic / pub-sub', 'Queue (point to point)'],
        ] },
        { type: 'p', text: "An event usually has an envelope (id, type, source, time) and a payload. The CNCF **CloudEvents** specification standardises that envelope so tools and brokers can route events without understanding their content, and **AsyncAPI** describes event-driven APIs the way OpenAPI describes HTTP APIs." },
        { type: 'code', lang: 'json', caption: 'An OrderPlaced event in the CloudEvents JSON format.', code: `{
  "specversion": "1.0",
  "id": "8d1f2c4e-7a21-4f5e-9d8a-0c3b6e1f2a90",
  "type": "com.example.order.placed",
  "source": "/orders",
  "time": "2026-12-07T10:15:00Z",
  "datacontenttype": "application/json",
  "data": { "orderId": "42", "customerId": "7", "total": 59.90, "currency": "EUR" }
}` },
      ],
    },
    {
      id: 'pub-sub',
      title: 'Publish/subscribe: one event, many reactions',
      blocks: [
        { type: 'p', text: "The central mechanism is **publish/subscribe**. The producer publishes to a topic; the broker delivers a copy to every subscription. Consumers are added and removed without touching the producer." },
        { type: 'diagram', id: 'eda-pubsub', title: 'Publish/subscribe', explain: 'The order service publishes an OrderPlaced event to the order events topic and continues immediately. The broker delivers a copy of the event to three subscribers: the payment service, the warehouse service and the analytics service. Each processes it independently; the order service does not know which subscribers exist.', dsl: `title "Publish/subscribe"
direction LR

service orders "Order service" comment="Producer: publishes facts, knows nothing about consumers"
topic events "Order events" comment="The broker keeps a delivery per subscription"
service pay "Payment service"
service wh "Warehouse service"
service bi "Analytics service" comment="Added later without changing the producer"

orders ~> events : OrderPlaced
events ~> pay
events ~> wh
events ~> bi

flow "Fan-out" color=#0ea5e9 {
  orders -> events "OrderPlaced #42" note="Publish and move on: no waiting for consumers"
  events -> pay, wh, bi "OrderPlaced #42" note="Every subscription receives its own copy"
}` },
        { type: 'callout', tone: 'note', title: 'Broker or no broker', text: "Pub/sub does not have to mean a big platform. Cloud services (Amazon SNS/EventBridge, Google Pub/Sub, Azure Event Grid and Service Bus), RabbitMQ exchanges, Kafka topics, NATS and even Redis Streams all implement variants of it. The model matters more than the product." },
      ],
    },
    {
      id: 'queues-vs-logs',
      title: 'Two broker models: queues and logs',
      blocks: [
        { type: 'p', text: "Brokers fall into two families that behave very differently once there is more than one consumer." },
        { type: 'p', text: "A **queue** delivers each message to one of the competing consumers and deletes it once that consumer acknowledges it. It is ideal for distributing work: add workers to go faster. Order is preserved in the queue, but with several workers processing in parallel, and with redeliveries after failures, messages can complete out of order." },
        { type: 'p', text: "A **log** (Kafka, Amazon Kinesis, Azure Event Hubs, Apache Pulsar's topics) appends events and keeps them for a retention period. Consumers track their own position (offset) and can re-read. Within a consumer group each partition is read by one consumer, so order is preserved per partition, and new groups can replay history." },
        { type: 'diagram', id: 'eda-queue-vs-log', title: 'Competing consumers on a queue versus readers of a log', explain: 'On the left, a job queue holds resize tasks; two workers compete for them, so the first task goes to worker A and the second to worker B, and each task is deleted after it is acknowledged. On the right, an event log keeps the events; a search indexer and a newly added audit service each read the same events from their own positions, and the audit service can start from the beginning of the log.', dsl: `title "Queue vs log"
direction LR

service up "Upload service"
queue jobs "Resize jobs queue" comment="Each message goes to ONE worker and is deleted after ack"
worker wa "Worker A"
worker wb "Worker B"

service cat "Catalog service"
topic log "Product events log" comment="Events are kept. Each reader has its own offset"
service idx "Search indexer" comment="Reads from its last offset"
service audit "Audit service" comment="New reader: replays from offset 0"

up ~> jobs
jobs ~> wa
jobs ~> wb
cat ~> log
log ~> idx
log ~> audit

flow "Work sharing vs replay" color=#8b5cf6 {
  up -> jobs "resize img-1"
  & cat -> log "PriceChanged p-13"
  up -> jobs "resize img-2"
  jobs -> wa "img-1" note="Queue: competing consumers split the work"
  & log -> idx "PriceChanged p-13" note="Log: every reader gets every event"
  jobs -> wb "img-2"
  & log -> audit "replay from offset 0"
}` },
        { type: 'table', caption: 'Queues and logs', head: ['', 'Queue', 'Log / stream'], rows: [
          ['After consumption', 'Deleted after acknowledgement', 'Kept until retention expires'],
          ['Many independent readers', 'Needs one queue per reader (fan-out via exchange/topic)', 'Built in: each reader keeps an offset'],
          ['Replay', 'Not possible once consumed', 'Re-read from any retained offset'],
          ['Scaling consumers', 'Add workers freely', 'Up to the number of partitions per group'],
          ['Per-message features', 'Priorities, delays, per-message retry and dead-lettering', 'Minimal: consumers decide'],
          ['Good for', 'Commands and background jobs', 'Event streams, integration, analytics, rebuilding state'],
        ] },
        { type: 'p', text: "For the details of the log model, including partitions, consumer groups and offsets, see [how Kafka works](/learn/kafka-explained)." },
      ],
    },
    {
      id: 'event-patterns',
      title: 'Four patterns people call "event-driven"',
      blocks: [
        { type: 'h3', text: '1. Event notification' },
        { type: 'p', text: "The event is a thin signal: `OrderPlaced { orderId: 42 }`. Consumers that need details call back the producer's API. It keeps events small and the producer in control of its data, but creates synchronous traffic back to the producer and couples consumers to its availability." },
        { type: 'h3', text: '2. Event-carried state transfer' },
        { type: 'p', text: "The event carries the data consumers need: customer, items, address. Consumers keep their own local copy and never call back, so they keep working when the producer is down. The price is larger events, duplicated data and a schema that many consumers depend on." },
        { type: 'diagram', id: 'eda-notification-vs-state', title: 'Event notification versus event-carried state transfer', explain: 'First, the customer service publishes a thin CustomerChanged event with only the id; the shipping service receives it and must call the customer service API to fetch the new address. Then the customer service publishes a full CustomerAddressChanged event that includes the address; the shipping service updates its local copy without calling back.', dsl: `title "Thin vs fat events"
direction LR

service cust "Customer service"
topic ev "Customer events"
service ship "Shipping service" comment="Needs the current delivery address"
database shipdb "Shipping DB" comment="Local copy of the addresses it needs"

cust ~> ev
ev ~> ship
ship -> cust : GET /customers/{id}
ship -> shipdb

flow "Notification, then state transfer" color=#f59e0b {
  cust -> ev "CustomerChanged {id: 7}" note="Event notification: just a signal"
  ev -> ship "CustomerChanged {id: 7}"
  ship -> cust "GET /customers/7" note="Callback: coupling to the producer's API and uptime"
  ship <- cust "address"
  cust -> ev "CustomerAddressChanged {id: 7, address}" note="Event-carried state transfer: the data travels in the event"
  ev -> ship "CustomerAddressChanged"
  ship -> shipdb "update local copy" note="No callback needed"
}` },
        { type: 'h3', text: '3. Event sourcing' },
        { type: 'p', text: "Event sourcing is about **storage**, not communication. Instead of storing the current state of an entity, a service stores the full sequence of events that changed it (`AccountOpened`, `MoneyDeposited`, `MoneyWithdrawn`) in an event store, and derives the current state by replaying them (usually helped by periodic snapshots). It gives a complete audit trail and the ability to rebuild state or answer new questions about the past. It also makes schema evolution, deletions (for example for privacy regulations) and simple queries harder. A system can be event-driven without event sourcing, and the reverse." },
        { type: 'h3', text: '4. CQRS' },
        { type: 'p', text: "**Command Query Responsibility Segregation** separates the model that handles writes (commands) from the models used for reads (queries). Often the write side publishes events and one or more read models (a search index, a denormalised table, a cache) are built from them. This lets each side be optimised independently, at the cost of read models that lag slightly behind." },
        { type: 'diagram', id: 'eda-cqrs', title: 'Event sourcing with a CQRS read model', explain: 'A client sends a deposit command to the account service. The service appends a MoneyDeposited event to the event store, which is the source of truth. A projector reads the new event and updates the balance read model. When the client then queries the balance, the query service answers from the read model, which may lag a moment behind the event store.', dsl: `title "Event sourcing + CQRS"
direction LR

browser client "Client"
service cmd "Account commands" comment="Validates commands against the current state"
datastore store "Event store" comment="Append-only: the source of truth"
worker proj "Projector" comment="Turns events into read-optimised views"
database view "Balance view"
service qry "Query service"

client -> cmd : POST /deposit
cmd -> store : append
store ~> proj
proj -> view
client -> qry : GET /balance
qry -> view

flow "Write, project, read" color=#22c55e {
  client -> cmd "deposit 50"
  cmd -> store "MoneyDeposited(50)" note="State is the sequence of events, not a row"
  client <- cmd "accepted"
  store -> proj "MoneyDeposited(50)"
  proj -> view "balance = 150" note="The read model is updated asynchronously"
  client -> qry "GET /balance"
  qry -> view "read"
  client <- qry "150" note="Reads may briefly lag behind writes"
}` },
        { type: 'callout', tone: 'warning', title: 'Do not adopt all four at once', text: "Event notification between services is a modest step. Event sourcing and CQRS are significant design commitments with real costs; use them for parts of the domain where the history is the business value (ledgers, audit-heavy workflows), not as a default for every service." },
      ],
    },
    {
      id: 'delivery-guarantees',
      title: 'Delivery guarantees, ordering and failures',
      blocks: [
        { type: 'p', text: "Asynchronous systems have to be designed for the messages they will actually get, not the ones they hoped for." },
        { type: 'list', items: [
          "**At-least-once delivery is the norm.** A consumer that crashes after processing but before acknowledging will see the message again. Make handlers **idempotent**: keep the ids of processed events, use upserts, or carry an idempotency key into external calls.",
          "**Ordering is limited.** Most brokers guarantee order only within a queue or a partition, and only for one consumer at a time. Key related events (all events of order 42) so they share a partition, and design consumers to tolerate events that arrive late, for example by checking versions.",
          "**Poison messages** (a message that always fails) must not block the stream. After a bounded number of retries, move it to a **dead-letter queue** and alert someone.",
          "**Dual writes** lose events: updating a database and publishing an event are two operations. Use the [transactional outbox](/learn/microservices-architecture-explained#data-consistency) or change data capture.",
          "**Schemas are contracts.** Version events, add fields in a backward-compatible way, and validate with a schema registry or contract tests.",
        ] },
        { type: 'diagram', id: 'eda-dlq', title: 'Retries and a dead-letter queue', explain: 'The invoice consumer receives a message from the invoices queue and fails to process it. The broker redelivers it after a delay; the second attempt fails as well. After the maximum number of attempts the broker moves the message to the dead-letter queue, where an operator is alerted, and the consumer continues with the next message.', dsl: `title "Dead-letter queue"
direction LR

queue q "Queue: invoices" comment="Redelivers failed messages a limited number of times"
worker inv "Invoice consumer"
queue dlq "Dead-letter queue" comment="Messages that failed every attempt, kept for inspection"
monitoring ops "Alerting"

q ~> inv
q ~> dlq
dlq ~> ops

flow "Poison message" color=#ef4444 {
  q -> inv "invoice 9 (attempt 1)"
  q <- inv "nack: parse error"
  q -> inv "invoice 9 (attempt 2)" delay=0.5s note="Retry after a backoff delay"
  q <- inv "nack: parse error"
  q -> dlq "invoice 9" note="Max attempts reached: park it instead of blocking the queue"
  dlq -> ops "alert" note="A human inspects, fixes and replays it"
  q -> inv "invoice 10" note="The rest of the stream keeps flowing"
}` },
      ],
    },
    {
      id: 'practical-example',
      title: 'Practical example: an event-driven inventory system',
      blocks: [
        { type: 'p', text: "A retailer sells online and in physical stores. Stock levels change from many sources: web orders, store sales, deliveries from suppliers and returns. Instead of every channel calling a central inventory API in its checkout path, each channel publishes events, and the inventory service maintains the stock levels and publishes its own `StockLevelChanged` events for whoever needs them." },
        { type: 'diagram', id: 'eda-inventory', title: 'Event-driven inventory', explain: 'The web shop publishes OrderPlaced, the store point-of-sale publishes ItemSold, and the warehouse publishes GoodsReceived, all to the sales and logistics event log. The inventory service consumes them, updates the stock in its database and publishes StockLevelChanged. The web shop updates its storefront availability from that event, and the purchasing service raises a supplier order when stock falls below the reorder point.', dsl: `title "Event-driven inventory"
direction LR

service web "Web shop"
service pos "Store POS"
service wms "Warehouse"
topic sales "Sales events log" comment="Keyed by product id: events for one product stay in order"
service inv "Inventory service" comment="Single owner of stock levels"
database invdb "Inventory DB"
topic stock "Stock levels log"
service buy "Purchasing service" comment="Reorders when stock is low"
cache avail "Storefront stock" comment="The web shop's read model of stock levels"

web ~> sales : OrderPlaced
pos ~> sales : ItemSold
wms ~> sales : GoodsReceived
sales ~> inv
inv -> invdb
inv ~> stock : StockLevelChanged
stock ~> avail
stock ~> buy

flow "A sale lowers stock and triggers a reorder" color=#22c55e {
  pos -> sales "ItemSold p-13 x2" note="The store does not call inventory in its checkout path"
  sales -> inv "ItemSold p-13 x2"
  inv -> invdb "p-13: 5 → 3" note="Idempotent update keyed by event id"
  inv -> stock "StockLevelChanged p-13 = 3"
  stock -> avail, buy "StockLevelChanged p-13 = 3" note="The shop shows 'only 3 left'; purchasing sees it is below the reorder point"
}` },
        { type: 'p', text: "Design notes: events are keyed by product id so all changes to one product are processed in order. The inventory service is the single writer of stock levels, which avoids conflicting updates. Store tills keep selling if the inventory service is down, because they only publish. The trade-off is that the web shop's availability can lag for a moment, so the final stock check happens when the order is confirmed." },
      ],
    },
    {
      id: 'common-mistakes',
      title: 'Common mistakes',
      blocks: [
        { type: 'list', items: [
          '**Events that are really commands.** `SendWelcomeEmail` published to a topic is a command in disguise; the producer still depends on that one consumer doing its job.',
          '**Assuming exactly-once delivery.** Plan for duplicates and make every handler idempotent.',
          '**Leaking internal models.** Publishing your database rows as events turns every schema change into a breaking change for consumers. Design events as a public contract.',
          '**Event chains nobody can see.** Long choreographies with no tracing or documentation become impossible to reason about. Use correlation ids, tracing and an event catalogue.',
          '**No plan for poison messages.** One bad message should end up in a dead-letter queue, not stop a partition.',
          '**Using events for queries.** Asking "what is the price of p-13?" through a request topic and waiting for a reply is a slow, fragile HTTP call.',
        ] },
      ],
    },
    {
      id: 'when-to-use',
      title: 'When to use event-driven architecture',
      blocks: [
        { type: 'p', text: "Use events at the boundaries where you want independence: between teams, between bounded contexts, between a fast front end and slow back-end work. Keep request/response where a user is waiting for an answer and the answer comes from one place." },
        { type: 'table', caption: 'Quick decision guide', head: ['Situation', 'Prefer'], rows: [
          ['User waits for a decision (pay, log in, check stock at checkout)', 'Synchronous call'],
          ['Several reactions to one fact', 'Events with pub/sub'],
          ['Distribute background work across workers', 'Queue with competing consumers'],
          ['Many consumers, replay, analytics, rebuilding read models', 'Event log (stream)'],
          ['Audit trail is the core value of the domain', 'Consider event sourcing for that part'],
          ['Reads and writes have very different shapes or load', 'Consider CQRS'],
        ] },
        { type: 'p', text: "If you are building services around these events, [microservices architecture explained](/learn/microservices-architecture-explained) covers gateways, sagas and failure handling, and [how Kafka works](/learn/kafka-explained) explains the most widely used event log in depth." },
      ],
    },
  ],
  related: ['kafka-explained', 'microservices-architecture-explained'],
  diagramTypes: ['event-driven-architecture-diagram', 'microservices-architecture-diagram'],
  templates: ['event-driven', 'cqrs', 'outbox', 'cdc-search'],
  references: [
    { title: 'What do you mean by "Event-Driven"?', publisher: 'Martin Fowler', url: 'https://martinfowler.com/articles/201701-event-driven.html' },
    { title: 'Event Sourcing', publisher: 'Martin Fowler', url: 'https://martinfowler.com/eaaDev/EventSourcing.html' },
    { title: 'CQRS', publisher: 'Martin Fowler', url: 'https://martinfowler.com/bliki/CQRS.html' },
    { title: 'Event-driven architecture style', publisher: 'Microsoft Azure Architecture Center', url: 'https://learn.microsoft.com/en-us/azure/architecture/guide/architecture-styles/event-driven' },
    { title: 'What is an event-driven architecture?', publisher: 'Amazon Web Services', url: 'https://aws.amazon.com/event-driven-architecture/' },
    { title: 'CloudEvents specification', publisher: 'CNCF', url: 'https://cloudevents.io/' },
    { title: 'AsyncAPI documentation', publisher: 'AsyncAPI Initiative', url: 'https://www.asyncapi.com/docs' },
    { title: 'Messaging patterns', publisher: 'Enterprise Integration Patterns (Hohpe and Woolf)', url: 'https://www.enterpriseintegrationpatterns.com/patterns/messaging/' },
    { title: 'AMQP 0-9-1 model explained', publisher: 'RabbitMQ documentation', url: 'https://www.rabbitmq.com/tutorials/amqp-concepts' },
    { title: 'Apache Kafka documentation', publisher: 'Apache Software Foundation', url: 'https://kafka.apache.org/documentation/' },
  ],
};
