import type { Article } from '../types';

export const microservicesExplained: Article = {
  slug: 'microservices-architecture-explained',
  status: 'published',
  title: 'Microservices architecture explained: components, communication patterns and real-world examples',
  seoTitle: 'Microservices architecture explained, with diagrams',
  description: 'How microservices architecture works: API gateway, service discovery, sync and async communication, data ownership, sagas and resilience, with animated diagrams.',
  summary: 'What a microservice really is, how requests and events move between services, how data stays consistent without a shared database, and when a monolith is the better choice.',
  category: 'microservices',
  alsoIn: ['distributed-systems'],
  tags: ['microservices', 'api gateway', 'service discovery', 'saga', 'circuit breaker'],
  difficulty: 'intermediate',
  published: '2026-12-07',
  updated: '2026-12-07',
  keywords: {
    primary: 'microservices architecture explained',
    secondary: ['how microservices communicate', 'microservices vs monolith', 'api gateway pattern', 'microservices communication patterns', 'database per service'],
    intent: 'Informational: a developer or tech lead wants to understand how a microservices system is put together and what it costs before adopting it.',
  },
  sections: [
    {
      id: 'what-are-microservices',
      title: 'What microservices are, and what problem they solve',
      blocks: [
        { type: 'p', text: "Microservices architecture builds one application as a set of **small services**, each running in its own process, each responsible for one business capability (orders, payments, catalog), each **owning its data**, and each deployable on its own. Services talk over the network: HTTP or gRPC calls, or messages through a broker." },
        { type: 'p', text: "The problem microservices solve is organisational as much as technical. In a large monolith, dozens of developers change the same codebase, every release ships everything, and one hot module forces the whole application to scale. Splitting along business boundaries lets a team change, test, deploy and scale its service without coordinating a release with everyone else." },
        { type: 'p', text: "That independence has a price: every boundary becomes a network call that can be slow or fail, data that used to live in one database is now spread across several, and you need automation, monitoring and tracing to operate dozens of deployables. Microservices replace in-process complexity with distributed-systems complexity." },
        { type: 'h3', text: 'When microservices make sense' },
        { type: 'list', items: [
          'Several teams work on the same product and release coordination has become the bottleneck.',
          'Parts of the system have very different scaling, availability or technology needs.',
          'The domain is understood well enough to draw stable boundaries between capabilities.',
          'You already have (or can build) automated deployment, centralised logging, metrics and tracing.',
        ] },
        { type: 'h3', text: 'When they do not' },
        { type: 'list', items: [
          'A small team or a new product whose boundaries are still moving: a well-structured monolith (a "modular monolith") changes faster.',
          'Services would share one database or must always be deployed together: that is a distributed monolith, with the costs of both styles and the benefits of neither.',
          'No operational tooling: debugging a request across ten services without tracing is guesswork.',
        ] },
      ],
    },
    {
      id: 'monolith-vs-microservices',
      title: 'From monolith to microservices',
      blocks: [
        { type: 'p', text: 'In a monolith, a checkout is a chain of function calls inside one process and one database transaction. If any step fails, the transaction rolls back and nothing is half done.' },
        { type: 'diagram', id: 'ms-monolith', title: 'A monolith: one process, one database', explain: 'The browser sends a checkout request to the shop application. Inside the same process, the orders, payments and inventory modules are called one after another, and all their writes go to one shared database in a single transaction, which is committed at the end. The browser receives the confirmation.', dsl: `title "Monolith"
direction LR

browser web "Browser"
system app "Shop application" {
  module orders "Orders module"
  module payments "Payments module"
  module stock "Inventory module"
}
database db "Shared database" comment="One schema, one transaction for the whole checkout"

web -> orders : POST /checkout
orders -> payments : function call
orders -> stock : function call
orders -> db
payments -> db
stock -> db

flow "Checkout in a monolith" color=#64748b {
  web -> orders "POST /checkout"
  orders -> payments "charge()" note="In-process call: nanoseconds, cannot be lost on the network"
  payments -> db "insert payment"
  orders -> stock "reserve()"
  stock -> db "update stock"
  orders -> db "insert order + COMMIT" note="One ACID transaction covers every step"
  web <- orders "200 OK"
}` },
        { type: 'p', text: "In a microservices version, the same capabilities are separate services with separate databases. The structure of the business stays the same; what changes is that every arrow between them is now a network hop, and there is no single transaction that spans them. The rest of this article is about the patterns that deal with those two facts." },
        { type: 'table', caption: 'Monolith and microservices compared', head: ['', 'Monolith', 'Microservices'], rows: [
          ['Deployment', 'One unit; every change ships everything', 'Each service ships independently'],
          ['Scaling', 'Scale the whole application', 'Scale each service by its own load'],
          ['Data', 'One database, ACID transactions across modules', 'Database per service; cross-service consistency is eventual'],
          ['Calls between parts', 'In-process, reliable, fast', 'Network calls: latency, timeouts, partial failure'],
          ['Operations', 'One thing to run and monitor', 'Many deployables: needs automation, tracing, central logs'],
          ['Best for', 'Small teams, young products, unclear boundaries', 'Several teams, stable boundaries, different scaling needs'],
        ] },
        { type: 'callout', tone: 'tip', title: 'Monolith first is a legitimate strategy', text: "Many successful systems start as a modular monolith with clear internal boundaries and extract services only when a boundary has proven stable and a team needs to own it. Extracting a well-separated module is much easier than merging services drawn along the wrong lines." },
      ],
    },
    {
      id: 'components',
      title: 'The building blocks of a microservices system',
      blocks: [
        { type: 'p', text: "Beyond the services themselves, most microservices systems share the same supporting components. Here is the path of a single read request through them." },
        { type: 'diagram', id: 'ms-gateway', title: 'API gateway, identity and service discovery', explain: 'A mobile app calls the API gateway. The gateway asks the identity provider to validate the access token, then looks up a healthy instance of the catalog service in the service registry and forwards the request. The catalog service reads from its own database and returns the product, and the gateway returns the response to the app.', dsl: `title "API gateway and discovery"
direction LR

mobile app "Mobile app"
gateway gw "API gateway" comment="Single entry point: routing, authentication, rate limiting, TLS"
auth idp "Identity provider" comment="Issues and validates access tokens (OAuth 2.0 / OpenID Connect)"
dns reg "Service discovery" comment="Registry or DNS: knows the healthy instances of each service"
cluster svc "Services" {
  service catalog "Catalog service"
  service orders "Order service"
  service users "User service"
}
database catdb "Catalog DB" comment="Owned by the catalog service only"

app -> gw : HTTPS
gw -> idp : validate token
gw -> reg : lookup
gw -> catalog
gw -> orders
gw -> users
catalog -> catdb

flow "GET /products/13" color=#0ea5e9 {
  app -> gw "GET /products/13"
  gw -> idp "validate token" note="Rejected here, a bad request never reaches a service"
  gw <- idp "valid: user 7"
  gw -> reg "where is catalog?" note="Client-side or server-side discovery finds a healthy instance"
  gw <- reg "10.0.3.17:8080"
  gw -> catalog "GET /products/13"
  catalog -> catdb "SELECT"
  gw <- catalog "200 product"
  app <- gw "200 product"
}` },
        { type: 'list', items: [
          "**API gateway**: the single entry point for clients. It routes each request to the right service and handles cross-cutting concerns once: TLS termination, authentication, rate limiting, request logging. A variant, **backend for frontend (BFF)**, gives each client type (web, mobile) its own gateway shaped for its screens.",
          "**Identity provider**: issues tokens (typically OAuth 2.0 / OpenID Connect). The gateway validates them; services trust the identity the gateway forwards, or validate the token themselves.",
          "**Service discovery**: instances start, stop and move, so callers need a way to find a healthy one. In Kubernetes, a Service object gives a stable DNS name and spreads traffic across healthy pods; outside it, a registry such as Consul or Eureka plays that role.",
          "**Database per service**: each service owns its data and others access it only through the service's API or events. This is what makes independent deployment real: a service can change its schema without breaking anyone.",
          "**Broker**: a message broker or event log (Kafka, RabbitMQ, a cloud queue) for asynchronous communication, covered below.",
          "**Observability**: centralised logs, metrics and distributed tracing so a request can be followed across services.",
        ] },
      ],
    },
    {
      id: 'communication',
      title: 'How microservices communicate',
      blocks: [
        { type: 'p', text: "There are two families of communication, and most systems use both." },
        { type: 'h3', text: 'Synchronous: request and response' },
        { type: 'p', text: "The caller sends a request (REST over HTTP, or gRPC) and waits for the answer. It is simple and natural for queries (\"what is in my cart?\") and for commands that need an immediate yes or no. The cost is **temporal coupling**: the caller is only as available as everything it calls. If the order service calls payments, which calls fraud detection, the availability of the chain is roughly the product of the three, and latency adds up." },
        { type: 'h3', text: 'Asynchronous: messages and events' },
        { type: 'p', text: "The sender publishes a message to a broker and moves on; receivers process it when they can. A **command** message asks one service to do something (\"charge order 42\"). An **event** states a fact that already happened (\"order 42 was placed\") and any number of services may react. Asynchronous messaging removes temporal coupling and absorbs load spikes, at the cost of eventual consistency and harder debugging." },
        { type: 'diagram', id: 'ms-communication', title: 'Synchronous call versus asynchronous event', explain: 'The order service makes a synchronous call to the payment service and waits for the result before answering the client. After the order is confirmed it publishes an OrderConfirmed event to the broker without waiting. The shipping and email services each receive the event from the broker and do their work independently; if one of them is down, the order is not affected and the event waits in the broker.', dsl: `title "Sync and async"
direction LR

gateway gw "API gateway"
service orders "Order service"
service pay "Payment service" comment="Synchronous: the order cannot be confirmed without its answer"
topic bus "Order events" comment="Asynchronous: the publisher does not wait for consumers"
service ship "Shipping service"
service email "Email service"

gw -> orders : POST /orders
orders -> pay : gRPC Charge
orders ~> bus : OrderConfirmed
bus ~> ship
bus ~> email

flow "Sync where needed, async elsewhere" color=#22c55e {
  gw -> orders "POST /orders"
  orders -> pay "Charge(order 42)" note="Sync: the client waits for this answer"
  orders <- pay "approved"
  gw <- orders "201 Created"
  orders -> bus "OrderConfirmed #42" note="Async: published after the decision, nobody waits"
  bus -> ship, email "OrderConfirmed #42" note="Each consumer reacts at its own pace"
}` },
        { type: 'table', caption: 'Choosing a communication style', head: ['Use', 'Synchronous (HTTP, gRPC)', 'Asynchronous (queue, event log)'], rows: [
          ['Caller needs the answer to continue', 'Yes: queries, validations', 'No: notifications, follow-up work'],
          ['Availability', 'Caller depends on callee being up', 'Broker buffers while consumers are down'],
          ['Consistency', 'Immediate for that call', 'Eventual'],
          ['Coupling', 'Caller knows the callee and its API', 'Publisher does not know its consumers'],
          ['Debugging', 'Straightforward stack of calls', 'Needs correlation ids and tracing'],
        ] },
        { type: 'p', text: "A good default: use synchronous calls for queries and for the few decisions the user is waiting for, and events for everything that happens as a consequence. Avoid long synchronous chains: each extra hop multiplies failure modes. For a detailed look at the asynchronous side, read [event-driven architecture explained](/learn/event-driven-architecture-explained)." },
      ],
    },
    {
      id: 'resilience',
      title: 'Failure handling: timeouts, retries and circuit breakers',
      blocks: [
        { type: 'p', text: "Once a function call becomes a network call, partial failure is normal. A dependency can be slow rather than down, which is worse: callers pile up threads and connections waiting, and the slowness spreads upstream (a **cascading failure**). Three patterns contain it." },
        { type: 'list', items: [
          '**Timeouts** on every remote call, shorter than the caller\'s own deadline. Waiting forever is never correct.',
          "**Retries with exponential backoff and jitter**, only for idempotent operations and only for errors that may be transient. Unbounded retries turn a slow service into a dead one.",
          "**Circuit breaker**: after too many failures, the breaker **opens** and calls fail immediately (or return a fallback) instead of waiting. After a cool-down it lets a few trial calls through (**half-open**); if they succeed it **closes** again.",
        ] },
        { type: 'diagram', id: 'ms-circuit-breaker', title: 'A circuit breaker around a slow dependency', explain: 'The product page service calls the recommendations service through a circuit breaker. The recommendations service has been timing out, so the breaker is open: the next call fails immediately and the product page returns its response with a default list instead of recommendations, without waiting. After the cool-down a single trial call goes through, succeeds, and the breaker closes again.', dsl: `title "Circuit breaker"
direction LR

browser web "Browser"
service page "Product page"
module cb "Circuit breaker" comment="A library inside the page service. States: closed, open (fail fast), half-open (trial calls)"
service recs "Recommendations" comment="Slow or failing dependency"

web -> page : GET /product/13
page -> cb
cb -> recs

flow "Fail fast, then recover" color=#ef4444 {
  web -> page "GET /product/13"
  page -> cb "get recommendations"
  page <- cb "open: fail fast" note="Too many recent timeouts: the breaker does not call the service"
  web <- page "200 page with default list" note="Degraded, but fast. No thread waits on a dead dependency"
  cb -> recs "trial call (half-open)" delay=1s note="After the cool-down, one call is allowed through"
  cb <- recs "200" note="Success closes the breaker; normal traffic resumes"
}` },
        { type: 'callout', tone: 'warning', title: 'Retries multiply load', text: "If each of three layers retries three times, one failing request at the bottom can become 27 calls. Retry at one layer only (usually the one closest to the user or the one with the idempotency key), and give every request an overall deadline." },
      ],
    },
    {
      id: 'data-consistency',
      title: 'Data ownership and consistency: sagas and the outbox',
      blocks: [
        { type: 'p', text: "With a database per service, an operation that spans services (place order, charge payment, reserve stock) cannot be one ACID transaction. Distributed two-phase commit exists but couples services tightly and is rarely available across modern databases and brokers. The common approach is a **saga**: a sequence of local transactions, each publishing an event or message that triggers the next step. If a step fails, the saga runs **compensating transactions** that undo the earlier steps in business terms (refund the payment, release the stock)." },
        { type: 'diagram', id: 'ms-saga', title: 'An order saga with compensation', explain: 'The order service creates the order in a pending state and asks the payment service to charge the customer, which succeeds. It then asks the inventory service to reserve stock, which fails because the item is out of stock. To compensate, the order service asks the payment service to refund the charge, then marks the order as cancelled. Each step is a local transaction in one service.', dsl: `title "Saga with compensation"
direction LR

service orders "Order service" comment="Orchestrates the saga and records its state"
database odb "Orders DB"
service pay "Payment service"
service inv "Inventory service"

orders -> odb
orders -> pay : charge / refund
orders -> inv : reserve

flow "Out of stock: compensate" color=#f59e0b {
  orders -> odb "order 42: PENDING" note="Step 1: local transaction in the order service"
  orders -> pay "charge 42"
  orders <- pay "charged" note="Step 2: local transaction in the payment service"
  orders -> inv "reserve items"
  orders <- inv "out of stock" note="Step 3 fails, so the earlier steps must be undone"
  orders -> pay "refund 42" note="Compensating transaction: a business-level undo"
  orders <- pay "refunded"
  orders -> odb "order 42: CANCELLED"
}` },
        { type: 'p', text: "Sagas come in two styles. In **orchestration**, as in the diagram, one component (here the order service) tells each participant what to do and tracks the state. In **choreography**, there is no coordinator: each service listens for events and publishes its own (`PaymentCharged`, `StockReservationFailed`). Orchestration is easier to follow and change for long flows; choreography has less coupling for short ones." },
        { type: 'p', text: "Every step of a saga has the same hidden problem: a service must update its database **and** send a message. If it crashes between the two, the system is inconsistent. The **transactional outbox** pattern fixes it: write the outgoing message into an outbox table in the same local transaction as the business change, and let a separate relay (polling, or change data capture) publish it to the broker. Consumers must still be idempotent, because the relay can publish a message more than once." },
        { type: 'code', lang: 'sql', caption: 'The outbox: business change and message in one local transaction.', code: `BEGIN;
UPDATE orders SET status = 'CONFIRMED' WHERE id = 42;
INSERT INTO outbox (id, aggregate_id, type, payload)
VALUES (gen_random_uuid(), 42, 'OrderConfirmed', '{"orderId": 42}');
COMMIT;
-- A relay reads new outbox rows and publishes them to the broker.` },
        { type: 'exercise', question: 'Why can a saga not simply "roll back" the payment the way a database transaction would?', answer: 'Because the payment was already committed in another service (and possibly at an external provider) and other parties may have seen it. A saga can only move forward with a new transaction that reverses the effect, such as a refund, which is visible in the history. Compensations must be designed per step and can themselves fail, so they need retries and idempotency.' },
      ],
    },
    {
      id: 'observability',
      title: 'Observability and distributed tracing',
      blocks: [
        { type: 'p', text: "In a monolith a stack trace tells you where a slow request spent its time. In microservices, one user request may touch ten services. **Distributed tracing** reconstructs the path: the first service creates a trace id, every call propagates it (the W3C `traceparent` header is the standard), and each service reports **spans** (timed operations) to a tracing backend. OpenTelemetry is the vendor-neutral standard for producing traces, metrics and logs." },
        { type: 'diagram', id: 'ms-tracing', title: 'One trace across three services', explain: 'The API gateway starts a trace and passes its trace id to the order service, which passes it on to the payment service in the traceparent header. Each service sends its span, with timings, to the tracing backend, which joins them into a single trace showing where the time was spent.', dsl: `title "Distributed tracing"
direction LR

gateway gw "API gateway" comment="Starts the trace"
service orders "Order service"
service pay "Payment service"
monitoring trace "Tracing backend" comment="Joins spans with the same trace id into one timeline"

gw -> orders : traceparent
orders -> pay : traceparent
gw ~> trace : spans
orders ~> trace
pay ~> trace

flow "Follow one request" color=#8b5cf6 {
  gw -> orders "POST /orders (trace 4bf9…)" note="The trace id travels with every call"
  orders -> pay "Charge (same trace id)"
  orders <- pay "approved"
  gw <- orders "201"
  pay -> trace "span: Charge 180 ms" note="Each service reports its own spans"
  & orders -> trace "span: create order 240 ms"
  & gw -> trace "span: POST /orders 260 ms"
}` },
        { type: 'p', text: "Add a **correlation id** to every log line and every message you publish, so that asynchronous work can be tied back to the request that caused it. Together with metrics per service (request rate, errors, latency), this is the minimum you need before splitting a system further." },
      ],
    },
    {
      id: 'practical-example',
      title: 'Practical example: an online shop',
      blocks: [
        { type: 'p', text: "Putting it together: a shop with web and mobile clients. Requests enter through a gateway. Catalog, cart, order, payment and shipping are separate services with their own storage (the cart lives in a cache, the catalog in a search index fed from its database). Checkout is a synchronous call to payments, because the customer waits for that answer; everything after the order is confirmed travels as events." },
        { type: 'diagram', id: 'ms-shop', title: 'Microservices online shop', explain: 'Web and mobile clients call the API gateway. The gateway routes catalog queries to the catalog service, which reads from a search index, and cart operations to the cart service, which stores carts in Redis. At checkout, the order service saves the order, calls the payment service synchronously, and publishes OrderConfirmed through its outbox to the event broker. The shipping service and the notification service consume that event independently.', dsl: `title "Online shop"
direction LR

browser web "Web"
mobile app "Mobile"
gateway gw "API gateway"
service catalog "Catalog service"
service cart "Cart service"
service orders "Order service"
service pay "Payment service"
service ship "Shipping service"
service notify "Notifications"
search idx "Search index" comment="Catalog read model, rebuilt from the catalog's events"
cache redis "Redis" comment="Carts: fast, short-lived data"
database odb "Orders DB" comment="Orders and outbox table"
topic bus "Event broker"
external psp "Payment provider"

web -> gw
app -> gw
gw -> catalog
gw -> cart
gw -> orders
catalog -> idx
cart -> redis
orders -> odb
orders -> pay : sync
pay -> psp
odb ~> bus : outbox relay
bus ~> ship
bus ~> notify

flow "Checkout" color=#22c55e {
  web -> gw "POST /checkout"
  gw -> orders "create order"
  orders -> odb "order PENDING"
  orders -> pay "charge"
  pay -> psp "authorize card" note="External call: timeout, retry with idempotency key"
  pay <- psp "authorized"
  orders <- pay "paid"
  orders -> odb "CONFIRMED + outbox row" note="Status change and event in one local transaction"
  web <- gw "order confirmed"
  odb -> bus "OrderConfirmed" note="The relay publishes the outbox row"
  bus -> ship, notify "OrderConfirmed"
}` },
        { type: 'p', text: "The trade-offs are explicit in the picture. The checkout depends synchronously on payments and the payment provider, so those calls carry timeouts and an idempotency key. Shipping and notifications can be down for minutes without losing orders. The catalog search index is eventually consistent with the catalog database, which is acceptable for browsing but would not be for stock levels at payment time." },
      ],
    },
    {
      id: 'common-mistakes',
      title: 'Common mistakes',
      blocks: [
        { type: 'list', items: [
          '**Splitting too early or along technical layers** ("a database service", "a validation service") instead of business capabilities.',
          '**Shared database.** Two services reading and writing the same tables cannot evolve independently.',
          '**Long synchronous call chains.** Latency and failure rates compound with every hop.',
          '**No timeouts, or retries everywhere.** Both turn a small incident into an outage.',
          '**Ignoring the dual-write problem.** Updating a database and publishing an event without an outbox (or CDC) loses events on crashes.',
          '**Non-idempotent consumers.** Brokers deliver at least once; duplicates will happen.',
          '**Too little observability.** Without tracing and correlation ids, every incident becomes archaeology.',
          '**Services that must be deployed together.** If a change always touches three services, the boundaries are wrong.',
        ] },
      ],
    },
    {
      id: 'when-to-use',
      title: 'Should you use microservices?',
      blocks: [
        { type: 'p', text: "Microservices are an answer to scale of organisation and to genuinely different runtime needs, not a default architecture. A practical decision path:" },
        { type: 'list', ordered: true, items: [
          'Start with a modular monolith with clear module boundaries and no shared tables between modules.',
          'Invest early in deployment automation, logging, metrics and tracing; you need them either way.',
          'Extract a service when a module has a stable boundary and a clear reason to be separate: a team that needs to release independently, very different scaling, or isolation of a risky dependency.',
          'Prefer asynchronous events between extracted services, and keep synchronous calls for queries and decisions the user waits for.',
          'Revisit boundaries that cause coordinated releases; merging two services is a valid fix.',
        ] },
        { type: 'p', text: "If you are designing the asynchronous side, continue with [event-driven architecture explained](/learn/event-driven-architecture-explained), and see [how Kafka works](/learn/kafka-explained) for the most common event log behind it." },
      ],
    },
  ],
  related: ['event-driven-architecture-explained', 'kafka-explained'],
  diagramTypes: ['microservices-architecture-diagram', 'software-architecture-diagram', 'system-design-diagram'],
  templates: ['microservices', 'saga', 'outbox', 'circuit-breaker'],
  references: [
    { title: 'Microservices', publisher: 'Martin Fowler and James Lewis', url: 'https://martinfowler.com/articles/microservices.html' },
    { title: 'MonolithFirst', publisher: 'Martin Fowler', url: 'https://martinfowler.com/bliki/MonolithFirst.html' },
    { title: 'Microservices architecture style', publisher: 'Microsoft Azure Architecture Center', url: 'https://learn.microsoft.com/en-us/azure/architecture/guide/architecture-styles/microservices' },
    { title: 'Circuit Breaker pattern', publisher: 'Microsoft Azure Architecture Center', url: 'https://learn.microsoft.com/en-us/azure/architecture/patterns/circuit-breaker' },
    { title: 'Pattern: API Gateway / Backends for Frontends', publisher: 'microservices.io (Chris Richardson)', url: 'https://microservices.io/patterns/apigateway.html' },
    { title: 'Pattern: Database per service', publisher: 'microservices.io (Chris Richardson)', url: 'https://microservices.io/patterns/data/database-per-service.html' },
    { title: 'Pattern: Saga', publisher: 'microservices.io (Chris Richardson)', url: 'https://microservices.io/patterns/data/saga.html' },
    { title: 'Pattern: Transactional outbox', publisher: 'microservices.io (Chris Richardson)', url: 'https://microservices.io/patterns/data/transactional-outbox.html' },
    { title: 'Service (Kubernetes concepts)', publisher: 'Kubernetes documentation', url: 'https://kubernetes.io/docs/concepts/services-networking/service/' },
    { title: 'Traces (OpenTelemetry concepts)', publisher: 'OpenTelemetry', url: 'https://opentelemetry.io/docs/concepts/signals/traces/' },
    { title: 'Addressing cascading failures', publisher: 'Google Site Reliability Engineering book', url: 'https://sre.google/sre-book/addressing-cascading-failures/' },
  ],
};
