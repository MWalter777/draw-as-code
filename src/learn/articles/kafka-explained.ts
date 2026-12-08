import type { Article } from '../types';

export const kafkaExplained: Article = {
  slug: 'kafka-explained',
  status: 'published',
  title: 'Apache Kafka explained: architecture, producers, consumers, partitions and consumer groups',
  seoTitle: 'Apache Kafka explained: how Kafka works, with diagrams',
  description: 'How Apache Kafka works: topics, partitions, brokers, producers, consumers, consumer groups, offsets and replication, explained with animated diagrams you can edit.',
  summary: 'What Kafka is, how a record travels from a producer to every consumer, and why partitions, consumer groups and offsets behave the way they do.',
  category: 'message-brokers',
  alsoIn: ['distributed-systems'],
  tags: ['kafka', 'event streaming', 'message broker', 'partitions', 'consumer groups'],
  difficulty: 'intermediate',
  published: '2026-12-07',
  updated: '2026-12-07',
  keywords: {
    primary: 'how kafka works',
    secondary: ['kafka architecture explained', 'kafka partitions explained', 'kafka consumer groups explained', 'kafka offsets', 'kafka replication'],
    intent: 'Informational: a developer who has heard of Kafka wants a correct mental model of its architecture before using it.',
  },
  sections: [
    {
      id: 'what-is-kafka',
      title: 'What Kafka is, and the problem it solves',
      blocks: [
        { type: 'p', text: "Apache Kafka is a distributed **event streaming platform**: a cluster of servers that stores streams of records (events) durably, in order, and lets many applications write and read them independently. An event is a small fact such as \"order 42 was placed\" or \"user 7 viewed product 13\", with a key, a value, a timestamp and optional headers." },
        { type: 'p', text: "Kafka exists because point-to-point integration does not scale. When the order service has to call the email service, the warehouse, analytics and fraud detection directly, every new consumer means a code change in the producer, and one slow consumer slows everyone down. With Kafka, the order service writes each event once to a **topic**; every system that cares reads that topic at its own pace, and new readers can be added later without touching the producer." },
        { type: 'p', text: "The key design choice is that Kafka is a **log**, not a queue. Reading a record does not remove it: records stay for a configured retention time (or size), so a consumer that was offline for an hour simply continues where it left off, and a brand-new consumer can replay history from the beginning." },
        { type: 'h3', text: 'When Kafka is a good fit' },
        { type: 'list', items: [
          'Many independent consumers need the same stream of events (fan-out).',
          'High, sustained throughput: thousands to millions of records per second.',
          'You need to replay past events, for example to rebuild a search index or a read model.',
          'Ordering matters per entity (per order, per account), not globally.',
          'Stream processing and data pipelines: change data capture, metrics, logs, clickstreams.',
        ] },
        { type: 'h3', text: 'When it is not' },
        { type: 'list', items: [
          'A handful of background jobs for one application: a simple job queue (or the database) is far less to operate.',
          'Request/response interactions where the caller needs an answer now: use HTTP or gRPC.',
          'Per-message routing rules, priorities or delayed delivery are central requirements: traditional brokers such as RabbitMQ model those directly.',
          'You cannot afford to run and monitor a distributed cluster, and no managed offering fits your budget.',
        ] },
      ],
    },
    {
      id: 'core-concepts',
      title: 'Core concepts',
      blocks: [
        { type: 'p', text: 'Kafka has few concepts, but each one matters for how your application behaves. The table summarises them; the following sections show each one moving.' },
        { type: 'table', caption: 'Kafka vocabulary', head: ['Concept', 'What it is'], rows: [
          ['Record (event)', 'Key, value, timestamp and headers. The key decides which partition the record goes to.'],
          ['Topic', 'A named stream of records, such as `orders`. Producers write to topics; consumers read them.'],
          ['Partition', 'A topic is split into partitions. Each partition is an ordered, append-only log stored on brokers.'],
          ['Offset', 'The position of a record inside one partition (0, 1, 2…). Offsets only have meaning per partition.'],
          ['Broker', 'A Kafka server. A cluster has several brokers; each stores some partitions.'],
          ['Producer', 'A client that writes records to a topic.'],
          ['Consumer', 'A client that reads records by polling the brokers (pull, not push).'],
          ['Consumer group', 'Consumers sharing a group id split the partitions of a topic between them; each group receives every record.'],
          ['Replica / leader', 'Each partition is copied to several brokers. One replica is the leader that serves writes; the others follow it.'],
          ['Retention', 'How long records are kept (time or size), or compaction: keep only the latest record per key.'],
        ] },
      ],
    },
    {
      id: 'producers-and-consumers',
      title: 'Producers and consumers: a decoupled pipeline',
      blocks: [
        { type: 'p', text: 'The simplest picture of Kafka has three parts. A producer sends a record to a topic. The broker appends it to the end of a partition log and acknowledges the write. A consumer, independently and at its own pace, asks the broker for records after the last offset it processed.' },
        { type: 'diagram', id: 'kafka-basic', title: 'A producer, a topic and a consumer', explain: 'The checkout service sends an "order placed" event to the orders topic on the Kafka broker and receives an acknowledgement. Separately, the email service polls the broker for new records, receives the event, sends the confirmation e-mail and then commits its offset so it will not read the same record again after a restart.', dsl: `title "Producer, topic, consumer"
direction LR

service checkout "Checkout service" comment="Producer: writes one event per placed order"
cluster kafka "Kafka cluster" {
  topic orders "Topic: orders" comment="Append-only log. Reading does not delete records"
}
service email "Email service" comment="Consumer: polls for new records and keeps track of its offset"

checkout ~> orders : produce
orders ~> email : consume (pull)

flow "Publish and consume" color=#f59e0b {
  checkout -> orders "order placed (offset 41)" note="The broker appends the record to the end of the partition"
  checkout <- orders "ack" note="With acks=all the ack arrives once every in-sync replica has the record"
  email -> orders "poll: records after offset 40?" note="Consumers pull. Kafka never pushes records to them"
  email <- orders "record at offset 41"
  email -> orders "commit offset 42" note="The committed offset is the next record to read, stored by Kafka for the group"
}` },
        { type: 'p', text: "Two details in this diagram are easy to miss. First, consumers **pull**: the broker never calls the email service. That is what lets a slow consumer fall behind without affecting the producer or other consumers. Second, the consumer **commits** an offset after processing. The committed offset is stored by Kafka (in an internal topic called `__consumer_offsets`) and tells the group where to resume after a crash or restart." },
        { type: 'callout', tone: 'note', title: 'Decoupled in three ways', text: "The checkout service does not know who reads its events (space), does not wait for them (time), and does not care how fast they are (rate). That triple decoupling is the main reason teams adopt Kafka." },
      ],
    },
    {
      id: 'partitions-and-ordering',
      title: 'Partitions, keys and ordering',
      blocks: [
        { type: 'p', text: "A topic is split into **partitions** so it can grow beyond one machine and be read in parallel. Each partition is an ordered log with its own offsets. Kafka guarantees order **within a partition**, not across a whole topic." },
        { type: 'p', text: "Which partition does a record go to? If the record has a key, the default partitioner hashes the key and picks a partition from the hash, so every record with the same key lands in the same partition, and therefore stays in order relative to the others with that key. Records without a key are spread across partitions for balance." },
        { type: 'diagram', id: 'kafka-partitions', title: 'Keys decide the partition', explain: 'The orders topic has three partitions. The checkout service sends three events. Two of them have the key customer-7 and both go to partition 1, one after the other, so they keep their order. The event for customer-3 hashes to partition 0. Ordering is only guaranteed between the two customer-7 events, because they share a partition.', dsl: `title "Partitions and keys"
direction LR

service checkout "Checkout service" comment="Uses the customer id as the record key"
group topic "Topic: orders (3 partitions)" {
  topic p0 "Partition 0" comment="Offsets 0, 1, 2… independent of the other partitions"
  topic p1 "Partition 1" comment="All records with key customer-7 end up here"
  topic p2 "Partition 2"
}

checkout ~> p0
checkout ~> p1
checkout ~> p2

flow "Same key, same partition" color=#8b5cf6 {
  checkout -> p1 "key=customer-7: order created" note="hash(key) picks partition 1"
  checkout -> p0 "key=customer-3: order created" note="A different key may land on a different partition"
  checkout -> p1 "key=customer-7: order paid" note="Same key, same partition: this record comes after 'order created'"
}` },
        { type: 'p', text: "This has practical consequences. If the order of events matters per order, use the order id (or customer id) as the key. If you need a total order across everything, you need a single partition, which also means a single consumer in a group can process it, so global ordering and parallelism are a direct trade-off." },
        { type: 'callout', tone: 'warning', title: 'Changing the partition count moves keys', text: "The key-to-partition mapping depends on the number of partitions. If you add partitions to an existing topic, new records for a key may go to a different partition than older ones, so per-key ordering is only guaranteed from that point on. Choose a partition count with headroom, and plan increases carefully." },
        { type: 'exercise', question: 'A topic has 6 partitions and records are keyed by account id. Is the order of two events for account A guaranteed? And the order between an event for account A and one for account B?', answer: 'Events for account A share a partition, so their relative order is preserved (as long as the partition count does not change). Events for A and B may be on different partitions, so there is no ordering guarantee between them.' },
      ],
    },
    {
      id: 'consumer-groups',
      title: 'Consumer groups: sharing work and fan-out',
      blocks: [
        { type: 'p', text: "Consumers that share a `group.id` form a **consumer group**. Kafka assigns each partition of the subscribed topics to exactly one consumer in the group, so the group processes the topic in parallel without two members handling the same record. A different group gets its own copy of the stream: every group sees every record." },
        { type: 'diagram', id: 'kafka-consumer-groups', title: 'Two consumer groups reading the same topic', explain: 'The orders topic has four partitions. The billing group has two consumers, each assigned two partitions. The analytics group has a single consumer that is assigned all four partitions. When a record is written to partition 0, it is delivered to billing consumer 1 (the owner of partition 0 in the billing group) and also to the analytics consumer, because each group reads the whole topic independently.', dsl: `title "Consumer groups"
direction TB

group topic "Topic: orders" {
  topic p0 "Partition 0"
  topic p1 "Partition 1"
  topic p2 "Partition 2"
  topic p3 "Partition 3"
}
group billing "Group: billing" {
  worker b1 "Billing consumer 1" comment="Owns partitions 0 and 1 in this group"
  worker b2 "Billing consumer 2" comment="Owns partitions 2 and 3 in this group"
}
group analytics "Group: analytics" {
  worker a1 "Analytics consumer" comment="Alone in its group, so it owns all four partitions"
}

p0 ~> b1
p1 ~> b1
p2 ~> b2
p3 ~> b2
p0 ~> a1
p1 ~> a1
p2 ~> a1
p3 ~> a1

flow "One record, two groups" color=#0ea5e9 {
  p0 -> b1, a1 "order 42" note="Each group gets the record once: billing via consumer 1, analytics via its only consumer"
  p3 -> b2, a1 "order 43" note="Partition 3 belongs to consumer 2 in billing"
}` },
        { type: 'p', text: "This is the rule to remember: **within a group, a partition is consumed by at most one member at a time**. It follows that the number of partitions caps the parallelism of a group. With four partitions, a fifth consumer in the billing group would sit idle." },
        { type: 'p', text: "When consumers join, leave or crash, the group **rebalances**: partitions are reassigned among the live members. During a rebalance, affected partitions are briefly not consumed, and a record that was processed but not yet committed will be processed again by the new owner. Kafka 4.0 made a new consumer group protocol generally available (KIP-848) that moves assignment to the broker and makes rebalances incremental, so they disturb far fewer partitions." },
        { type: 'table', caption: 'Partitions versus consumers in one group', head: ['Situation', 'Result'], rows: [
          ['Fewer consumers than partitions', 'Some consumers own several partitions. Works fine.'],
          ['Equal numbers', 'One partition per consumer: maximum parallelism for that topic.'],
          ['More consumers than partitions', 'The extra consumers are idle (useful only as hot standbys).'],
        ] },
      ],
    },
    {
      id: 'offsets-and-delivery',
      title: 'Offsets, retention and delivery guarantees',
      blocks: [
        { type: 'p', text: "Because Kafka keeps records after they are read, the only state a consumer needs is its **committed offset** per partition. Where you commit relative to processing decides the delivery semantics your application sees:" },
        { type: 'list', items: [
          '**At most once**: commit before processing. A crash after the commit but before processing loses that record for this group.',
          '**At least once**: process, then commit. A crash after processing but before the commit makes the next owner process the record again. This is the common default; handlers must tolerate duplicates.',
          "**Exactly once**: Kafka provides it for read-process-write pipelines that stay inside Kafka, using the idempotent producer plus transactions (offsets are committed in the same transaction as the output). Side effects outside Kafka, such as sending an e-mail or calling a payment API, still need idempotency on your side.",
        ] },
        { type: 'code', lang: 'java', caption: 'An at-least-once consumer loop with the Java client: process the batch, then commit.', code: `props.put("group.id", "billing");
props.put("enable.auto.commit", "false");
KafkaConsumer<String, String> consumer = new KafkaConsumer<>(props);
consumer.subscribe(List.of("orders"));

while (running) {
  ConsumerRecords<String, String> records = consumer.poll(Duration.ofMillis(500));
  for (ConsumerRecord<String, String> r : records) {
    billing.handle(r.key(), r.value()); // must be idempotent: a record can arrive twice
  }
  consumer.commitSync(); // commit only after the batch was processed
}` },
        { type: 'p', text: "Retention is independent of consumption. A topic can keep records for seven days, for a size limit, or forever; with **log compaction** Kafka keeps at least the latest record for each key, which turns a topic into a changelog of current state (useful for tables of customers, prices or configuration)." },
        { type: 'callout', tone: 'tip', title: 'Make consumers idempotent', text: "Design every handler so that processing the same record twice has the same effect as once: upsert by id, store the ids (or offsets) you already handled, or use the record key as an idempotency key for external calls. It turns rare duplicates from incidents into non-events." },
      ],
    },
    {
      id: 'replication',
      title: 'Brokers and replication',
      blocks: [
        { type: 'p', text: "Every partition is replicated to several brokers (the **replication factor**, commonly 3). One replica is the **leader**; producers write to it and, by default, consumers read from it. The other replicas are **followers** that continuously fetch new records from the leader. Replicas that are fully caught up form the **in-sync replica set (ISR)**." },
        { type: 'diagram', id: 'kafka-replication', title: 'Replication with acks=all', explain: 'Partition 0 of the orders topic has three replicas on three brokers. The leader is on broker 1. The producer writes a record to the leader. The followers on brokers 2 and 3 fetch it from the leader in parallel. Only when the in-sync replicas have the record does the leader acknowledge the write to the producer. If broker 1 fails, a follower from the in-sync set becomes the new leader without losing acknowledged records.', dsl: `title "Replication"
direction LR

service producer "Producer" comment="acks=all: wait until every in-sync replica has the record"
group br1 "Broker 1" {
  topic lead "Leader replica" comment="Handles writes and, by default, reads for this partition"
}
group br2 "Broker 2" {
  topic f1 "Follower replica" comment="Fetches new records from the leader"
}
group br3 "Broker 3" {
  topic f2 "Follower replica" comment="If the leader fails, an in-sync follower takes over"
}

producer -> lead : produce
lead ~> f1 : replicate (followers fetch)
lead ~> f2 : replicate (followers fetch)

flow "acks=all write" color=#ef4444 {
  producer -> lead "record" note="Writes always go to the partition leader"
  f1 -> lead "fetch" note="Followers pull from the leader, like consumers do"
  & f2 -> lead "fetch"
  f1 <- lead "record"
  & f2 <- lead "record"
  producer <- lead "ack" note="Acknowledged once all in-sync replicas have it"
}` },
        { type: 'p', text: "Durability is a combination of three settings. The producer's `acks=all` (the default since Kafka 3.0, together with `enable.idempotence=true`) waits for the in-sync replicas. The topic's `min.insync.replicas` (often 2 with a replication factor of 3) makes the leader refuse writes when too few replicas are in sync, rather than accept writes it could lose. And the replication factor decides how many broker failures you survive." },
        { type: 'p', text: "Cluster metadata (which broker leads which partition, topic configuration) is managed by a group of **controllers**. Since Kafka 4.0 this always uses KRaft, Kafka's built-in Raft-based quorum; ZooKeeper is no longer used, which removes a separate system to operate." },
      ],
    },
    {
      id: 'practical-example',
      title: 'Practical example: an ecommerce order pipeline',
      blocks: [
        { type: 'p', text: "Here is how the pieces combine in a realistic system. The order service publishes `OrderPlaced` events keyed by order id. Payment, inventory and notification services each run their own consumer group, so each receives every order. Analytics loads everything into a warehouse without any team having to change their service. To close the loop (not drawn, to keep the picture readable), payment publishes `PaymentSucceeded` or `PaymentFailed` to a second topic, and a consumer group owned by the order service reads it to update the order status." },
        { type: 'diagram', id: 'kafka-ecommerce', title: 'Order processing with Kafka', explain: 'The web shop sends the order to the order service, which stores it as pending, publishes an OrderPlaced event keyed by order id to the orders topic, and answers the customer straight away. Four consumer groups then read the same event independently: payments charges the card, inventory reserves stock, notifications e-mails the customer and an analytics connector copies the event to the data warehouse.', dsl: `title "Ecommerce with Kafka"
direction LR

browser web "Web shop" comment="Customer places an order"
service orders "Order service" comment="Owns orders. Publishes OrderPlaced after saving the order"
database ordersdb "Orders DB"
cluster kafka "Kafka" {
  topic t_orders "orders topic" comment="Key: order id, so all events of one order stay in order"
}
service pay "Payment service" comment="Consumer group: payments"
service inv "Inventory service" comment="Consumer group: inventory"
service notify "Notifications" comment="Consumer group: notifications"
worker etl "Analytics loader" comment="Consumer group: analytics"
database dwh "Data warehouse"

web -> orders : POST /orders
orders -> ordersdb
orders ~> t_orders : OrderPlaced
t_orders ~> pay
t_orders ~> inv
t_orders ~> notify
t_orders ~> etl
etl -> dwh

flow "Place an order" color=#22c55e {
  web -> orders "POST /orders"
  orders -> ordersdb "insert order (PENDING)"
  orders -> t_orders "OrderPlaced #42" note="Keyed by order id"
  web <- orders "202 Accepted" note="The customer gets an answer before payment completes"
  t_orders -> pay, inv, notify, etl "OrderPlaced #42" note="Four groups, four independent reactions"
  etl -> dwh "load"
}` },
        { type: 'p', text: "Notice the design decisions. The web request returns as soon as the order is stored and the event is published, so a slow payment provider does not block the checkout page. Each consumer can be deployed, scaled and even replayed independently. The price is **eventual consistency**: for a moment the order exists but is not paid yet, and the user interface must show that state honestly." },
        { type: 'callout', tone: 'warning', title: 'The dual-write problem', text: "Writing to the database and then publishing to Kafka are two separate operations: if the service crashes between them, the order exists but no event was sent. The usual fix is the [transactional outbox](/learn/microservices-architecture-explained#data-consistency): write the event to an outbox table in the same database transaction, and let a relay (or change data capture) publish it." },
      ],
    },
    {
      id: 'common-mistakes',
      title: 'Common mistakes',
      blocks: [
        { type: 'list', items: [
          '**Assuming global ordering.** Kafka orders records per partition only. Key by the entity whose order matters.',
          '**Too few partitions.** They cap consumer parallelism and are disruptive to increase later for keyed topics.',
          '**Too many partitions.** Each one costs memory, file handles and recovery time. Size for expected throughput with headroom, not "as many as possible".',
          '**Non-idempotent consumers.** At-least-once delivery means duplicates after crashes and rebalances.',
          '**Long processing inside the poll loop.** If a consumer does not poll again within `max.poll.interval.ms`, it is considered failed and its partitions are reassigned, which can cause repeated rebalances.',
          '**Using Kafka as a request/response bus.** Correlating replies over topics is possible but adds latency and complexity compared with a direct call.',
          '**Ignoring schemas.** Without an agreed, versioned schema (Avro, Protobuf or JSON Schema), one producer change can break every consumer.',
        ] },
      ],
    },
    {
      id: 'when-to-use',
      title: 'When to use Kafka, and alternatives',
      blocks: [
        { type: 'p', text: 'Kafka is a strong choice when events are a shared, long-lived asset that several teams build on. It is a heavy choice for a single application that needs a work queue.' },
        { type: 'table', caption: 'Kafka compared with a traditional message queue', head: ['', 'Kafka (log)', 'Traditional queue (e.g. RabbitMQ, SQS)'], rows: [
          ['After a message is read', 'Kept until retention expires; other groups and replays can read it', 'Removed once acknowledged'],
          ['Ordering', 'Per partition', 'Per queue, weakened by multiple competing consumers and redeliveries'],
          ['Scaling consumers', 'Up to the number of partitions per group', 'Add workers to the queue'],
          ['Per-message features', 'Minimal: the consumer decides what to do', 'Routing, priorities, delays, per-message acknowledgements and dead-lettering'],
          ['Typical use', 'Event streams, pipelines, many consumers, replay', 'Task distribution, commands, work queues'],
        ] },
        { type: 'p', text: "Kafka 4.0 also introduced, as early access, **share groups** (KIP-932): a queue-like way of consuming where several consumers can process records from the same partition, with per-record acknowledgement. Check the documentation of your Kafka version before relying on it." },
        { type: 'p', text: "To see how Kafka fits into a wider design, continue with [event-driven architecture](/learn/event-driven-architecture-explained), where Kafka is one of several broker choices, and with [microservices communication](/learn/microservices-architecture-explained#communication)." },
      ],
    },
  ],
  related: ['event-driven-architecture-explained', 'microservices-architecture-explained'],
  diagramTypes: ['event-driven-architecture-diagram', 'microservices-architecture-diagram'],
  templates: ['event-driven', 'cdc-search', 'outbox'],
  references: [
    { title: 'Apache Kafka documentation', publisher: 'Apache Software Foundation', url: 'https://kafka.apache.org/documentation/' },
    { title: 'Apache Kafka 4.0 release announcement', publisher: 'Apache Kafka blog', url: 'https://kafka.apache.org/blog/2025/03/18/apache-kafka-4.0.0-release-announcement/' },
    { title: 'KIP-500: Replace ZooKeeper with a self-managed metadata quorum', publisher: 'Apache Kafka wiki', url: 'https://cwiki.apache.org/confluence/display/KAFKA/KIP-500%3A+Replace+ZooKeeper+with+a+Self-Managed+Metadata+Quorum' },
    { title: 'KIP-848: The next generation of the consumer rebalance protocol', publisher: 'Apache Kafka wiki', url: 'https://cwiki.apache.org/confluence/display/KAFKA/KIP-848%3A+The+Next+Generation+of+the+Consumer+Rebalance+Protocol' },
    { title: 'KIP-679: Producer will enable the strongest delivery guarantee by default', publisher: 'Apache Kafka wiki', url: 'https://cwiki.apache.org/confluence/display/KAFKA/KIP-679%3A+Producer+will+enable+the+strongest+delivery+guarantee+by+default' },
    { title: 'Kafka Streams documentation', publisher: 'Apache Software Foundation', url: 'https://kafka.apache.org/documentation/streams/' },
    { title: 'Pattern: Transactional outbox', publisher: 'microservices.io (Chris Richardson)', url: 'https://microservices.io/patterns/data/transactional-outbox.html' },
  ],
};
