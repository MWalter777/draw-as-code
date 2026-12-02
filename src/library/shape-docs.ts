import type { GroupKind, NodeKind } from '../model/types';

/**
 * Plain-language documentation for every element, shown in the inspector and the palette.
 * Pure data (no DOM / React) so the web app and a future React Native app can share it.
 */
export interface ShapeDoc {
  /** One sentence: what this thing is. */
  what: string;
  /** Why you would put it in a system / what problem it solves. */
  use: string;
  /** How to draw it well in a diagram: what it usually connects to. */
  how: string;
  /** Real products or code examples. */
  examples: string[];
}

export const SHAPE_DOCS: Record<NodeKind, ShapeDoc> = {
  // Clients
  browser: {
    what: 'An app that runs in a web browser: the website or single-page app people use.',
    use: 'Shows where requests start: every click or page load in the browser becomes a call to your system.',
    how: 'Put it on the left. Connect it to DNS, a CDN or the API gateway / load balancer it talks to.',
    examples: ['React or Vue SPA', 'Server-rendered website', 'Admin dashboard'],
  },
  mobile: {
    what: 'An app installed on a phone or tablet (iOS or Android).',
    use: 'Like a web client, but it can work offline, get push notifications and ships through app stores.',
    how: 'Connect it to the API gateway or backend-for-frontend. Add a push service if it receives notifications.',
    examples: ['iOS app', 'Android app', 'React Native / Flutter app'],
  },
  user: {
    what: 'A person (or role) who uses the system.',
    use: 'Makes clear who starts a story, e.g. a customer buying or an admin approving.',
    how: 'Put it first and connect it to the client app they use, not straight to servers.',
    examples: ['Customer', 'Admin', 'Support agent'],
  },
  // Edge
  dns: {
    what: 'The Domain Name System: turns a name like shop.com into the IP address of a server.',
    use: 'It is the very first step of almost every web request, and lets you move servers without changing the name.',
    how: 'Connect the client to DNS, and in a flow show "where is shop.com?" then the answer coming back.',
    examples: ['Route 53', 'Cloudflare DNS', 'Google Cloud DNS'],
  },
  cdn: {
    what: 'A Content Delivery Network: copies of your files on servers close to users around the world.',
    use: 'Makes pages, images and videos load fast and takes load off your servers.',
    how: 'Put it between the client and your storage or web servers. A "miss" step shows it fetching from the origin.',
    examples: ['CloudFront', 'Fastly', 'Akamai', 'Cloudflare'],
  },
  firewall: {
    what: 'A filter that blocks unwanted network traffic; a WAF blocks malicious HTTP requests.',
    use: 'Protects the system from attacks such as SQL injection, bots and DDoS before they reach your code.',
    how: 'Place it in front of the load balancer or gateway so every request passes through it.',
    examples: ['AWS WAF', 'Cloudflare WAF', 'iptables'],
  },
  loadbalancer: {
    what: 'Spreads incoming requests across several copies of a server.',
    use: 'Lets you add servers to handle more traffic and keeps working when one server fails.',
    how: 'Connect clients to it and fan out to two or more identical services (use "a -> b, c").',
    examples: ['AWS ALB / NLB', 'NGINX', 'HAProxy', 'Kubernetes Ingress'],
  },
  gateway: {
    what: 'A single entry point that routes API calls to the right backend service.',
    use: 'Handles common work in one place: authentication, rate limits, routing and request logging.',
    how: 'Connect clients to it, then fan out to the services it routes to. Often checks tokens with Auth.',
    examples: ['Amazon API Gateway', 'Kong', 'Apigee', 'Backend-for-frontend'],
  },
  // Compute
  service: {
    what: 'A program that runs all the time and offers an API for one part of the business.',
    use: 'Splitting a system into services lets teams build, deploy and scale each part on its own.',
    how: 'Connect it to the data it owns (its database) and to the services or queues it calls.',
    examples: ['Orders service', 'Users API', 'Payments service'],
  },
  function: {
    what: 'A small piece of code that runs only when an event triggers it (serverless).',
    use: 'No servers to manage and you pay only while it runs; great for bursts and glue code.',
    how: 'Connect the trigger (gateway, queue, storage event) to it, and it to the data it reads or writes.',
    examples: ['AWS Lambda', 'Google Cloud Functions', 'Azure Functions'],
  },
  container: {
    what: 'A packaged app with everything it needs to run, started from an image.',
    use: 'Runs the same way on a laptop and in production, and starts in seconds.',
    how: 'Put it inside a cluster or namespace container. Connect it like a service.',
    examples: ['Docker container', 'Kubernetes pod', 'ECS task'],
  },
  worker: {
    what: 'A background process that does slow or scheduled work, not tied to a user request.',
    use: 'Keeps the app fast: emails, reports and image processing happen later, in the background.',
    how: 'Connect a queue or topic to it with an async edge (~>), and it to whatever it updates.',
    examples: ['Email sender', 'Cron job', 'Queue consumer'],
  },
  server: {
    what: 'A whole machine, physical or virtual, that you manage yourself.',
    use: 'Full control of the operating system; common for legacy apps and special hardware.',
    how: 'Use it where you run software directly on a host. Group several in an autoscaling group.',
    examples: ['EC2 instance', 'Compute Engine VM', 'Bare-metal server'],
  },
  // Data
  database: {
    what: 'A relational (SQL) database: data in tables with rows, columns and relations.',
    use: 'The safe home for important data that must stay consistent, like orders and payments.',
    how: 'Connect the service that owns it. Label the edge with what happens: "SELECT", "INSERT".',
    examples: ['PostgreSQL', 'MySQL', 'Amazon RDS / Aurora', 'SQL Server'],
  },
  nosql: {
    what: 'A database that stores documents or key-value items instead of strict tables.',
    use: 'Scales out easily and fits flexible data such as catalogs, sessions or user profiles.',
    how: 'Connect the service or function that reads and writes it.',
    examples: ['MongoDB', 'DynamoDB', 'Cassandra', 'Firestore'],
  },
  cache: {
    what: 'Very fast in-memory storage that keeps copies of data you read often.',
    use: 'Answers repeated questions in microseconds and protects the database from load.',
    how: 'Connect the service to it; in a flow show a "cache miss" going on to the database.',
    examples: ['Redis', 'Memcached', 'ElastiCache'],
  },
  storage: {
    what: 'Object storage: a place for files of any size (images, videos, backups) addressed by key.',
    use: 'Cheap, practically unlimited and durable storage for files, usually behind a CDN.',
    how: 'Connect the services that upload files and the CDN that serves them.',
    examples: ['Amazon S3', 'Google Cloud Storage', 'Azure Blob Storage'],
  },
  table: {
    what: 'One table inside a database, such as "users" or "orders".',
    use: 'Shows exactly which data a step reads or changes, which is useful when explaining a query.',
    how: 'Put tables inside a group named after the database, and connect the code that queries them.',
    examples: ['users', 'orders', 'order_items'],
  },
  file: {
    what: 'A single file or document: a CSV export, a config file, an uploaded PDF.',
    use: 'Makes it visible when data moves as a file rather than through an API.',
    how: 'Connect the program that writes it and the one that reads it.',
    examples: ['report.csv', 'config.yaml', 'invoice.pdf'],
  },
  search: {
    what: 'A search engine index built for fast full-text search and filtering.',
    use: 'Lets users search products or logs by words, typos included, much faster than a database.',
    how: 'Feed it from the main database (often through events) and connect the search service to it.',
    examples: ['Elasticsearch', 'OpenSearch', 'Algolia'],
  },
  // Messaging
  queue: {
    what: 'A waiting line of messages: one side adds work, a worker takes it later.',
    use: 'Decouples parts of the system and absorbs bursts: nothing is lost if the worker is slow or down.',
    how: 'Producer ~> queue ~> worker, using async edges (~>).',
    examples: ['Amazon SQS', 'RabbitMQ', 'Azure Service Bus'],
  },
  topic: {
    what: 'A publish/subscribe channel or stream: every subscriber gets its own copy of each event.',
    use: 'One event ("OrderPlaced") can trigger many reactions without the sender knowing about them.',
    how: 'Publisher ~> topic, then fan out with async edges to every consumer.',
    examples: ['Apache Kafka', 'Amazon SNS / Kinesis', 'Google Pub/Sub', 'NATS'],
  },
  // Ops & security
  monitoring: {
    what: 'Collects metrics, logs and traces so you can see how the system behaves.',
    use: 'Tells you something is wrong (alerts) and helps you find why.',
    how: 'Connect services to it with dashed or async edges; it usually is not part of the main flows.',
    examples: ['Prometheus + Grafana', 'Datadog', 'CloudWatch', 'OpenTelemetry'],
  },
  auth: {
    what: 'The identity provider: signs users in and issues tokens that prove who they are.',
    use: 'Centralises login, passwords and permissions so every service can trust the same token.',
    how: 'Connect the client (to sign in) and the gateway or services (to verify tokens).',
    examples: ['Auth0 / Okta', 'Amazon Cognito', 'Keycloak', 'Azure AD'],
  },
  kms: {
    what: 'A key management service or hardware security module that guards encryption keys.',
    use: 'Keys never leave it in plain form, so data stays safe even if storage is stolen.',
    how: 'Connect the app that asks it to encrypt, decrypt or create data keys.',
    examples: ['AWS KMS', 'Azure Key Vault', 'Google Cloud KMS', 'HSM'],
  },
  certificate: {
    what: 'A digital certificate or the authority (CA) that signs it; it proves a server\'s identity.',
    use: 'Lets a browser check it is really talking to your site before encrypting traffic (TLS).',
    how: 'Connect the server that presents it and the client that verifies it.',
    examples: ["Let's Encrypt", 'X.509 certificate', 'Internal PKI'],
  },
  secret: {
    what: 'A secret value: a password, API key, private key or token.',
    use: 'Shows where sensitive values live and who can read them.',
    how: 'Keep it in a secrets manager and connect only the services that load it.',
    examples: ['Private key', 'Database password', 'AWS Secrets Manager entry'],
  },
  // Code
  class: {
    what: 'A blueprint in code: it defines the data (fields) and behaviour (methods) of its objects.',
    use: 'Shows the building blocks of a program and how they depend on or call each other.',
    how: 'Connect it to the interfaces it implements and the classes it uses. Put related classes in a group.',
    examples: ['OrderService', 'EmailNotifier', 'PaymentProcessor'],
  },
  interface: {
    what: 'A contract: a list of methods that classes promise to implement, without the code.',
    use: 'Lets code depend on "what" instead of "how", so implementations can be swapped (e.g. in tests).',
    how: 'Point callers at the interface and connect it to each class that implements it.',
    examples: ['PaymentGateway', 'Repository<T>', 'Comparable'],
  },
  object: {
    what: 'A concrete instance of a class, living in memory while the program runs.',
    use: 'Shows the actual things that exist at run time, e.g. "cart #42" or the single shared logger.',
    how: 'Name it like "order: Order" and connect the objects that send messages to each other.',
    examples: ['currentUser: User', 'logger (singleton)', 'cart #42'],
  },
  enum: {
    what: 'A type with a fixed list of named values.',
    use: 'Makes allowed values explicit, e.g. the possible statuses of an order.',
    how: 'Connect it to the classes or records that use it.',
    examples: ['OrderStatus { NEW, PAID, SHIPPED }', 'Role { ADMIN, USER }'],
  },
  method: {
    what: 'A single function or method: one action a piece of code can perform.',
    use: 'Zooms in on the call chain: which function calls which, step by step.',
    how: 'Name it with parentheses, e.g. "placeOrder()", and connect calls in order.',
    examples: ['placeOrder()', 'validate(input)', 'handleRequest(req)'],
  },
  record: {
    what: 'A plain data object (DTO, struct, entity) that just holds fields, with little behaviour.',
    use: 'Shows what data travels between parts of the code or over an API.',
    how: 'Connect the code that creates it and the code that consumes it.',
    examples: ['OrderDTO', 'UserProfile', 'struct Point { x, y }'],
  },
  module: {
    what: 'A self-contained part of the codebase with a clear responsibility and public API.',
    use: 'Shows the high-level structure of an application and which parts depend on which.',
    how: 'Connect modules by their dependencies; keep arrows pointing one way to avoid cycles.',
    examples: ['auth module', 'billing component', 'UI layer'],
  },
  package: {
    what: 'A reusable library installed from a package manager.',
    use: 'Makes third-party dependencies visible, which matters for security and upgrades.',
    how: 'Connect the modules or classes that import it.',
    examples: ['express (npm)', 'requests (pip)', 'Spring Boot'],
  },
  caller: {
    what: 'The code that uses a component: the "client" side of a call inside a program.',
    use: 'Shows the starting point of a code-level story, like main() or a controller.',
    how: 'Put it on the left and connect it to the interface or class it calls.',
    examples: ['main()', 'Controller', 'Unit test'],
  },
  event: {
    what: 'A message that says something happened (event) or asks for something (command).',
    use: 'Makes the data travelling between producers and consumers visible as its own thing.',
    how: 'Producer -> event -> handlers, or use it as a step label on a queue or topic.',
    examples: ['OrderPlaced', 'UserRegistered', 'SendEmail command'],
  },
  state: {
    what: 'One state in a state machine, such as "Paid" or "Shipped".',
    use: 'Explains life cycles: what can happen next from each state.',
    how: 'Connect states with edges labelled by the event that moves between them.',
    examples: ['Draft', 'Paid', 'Shipped', 'Cancelled'],
  },
  endpoint: {
    what: 'One API route a service exposes, like "POST /orders", or a webhook URL.',
    use: 'Shows exactly which operation a client calls, not just which service.',
    how: 'Put endpoints inside the service group and connect the caller to them.',
    examples: ['GET /items', 'POST /orders', 'Stripe webhook'],
  },
  // External
  // Algorithms & flowcharts
  start: {
    what: 'Where an algorithm begins, with its input (the rounded "terminal" of a flowchart).',
    use: 'Shows the entry point and what the algorithm receives, e.g. "an array of numbers".',
    how: 'Put one at the top and connect it to the first step. Say the input in the comment.',
    examples: ['Start: array [5, 1, 4]', 'main()', 'Start: graph and source vertex'],
  },
  end: {
    what: 'Where an algorithm stops and what it returns.',
    use: 'Makes every exit visible: a flowchart can have several, such as "found" and "not found".',
    how: 'Connect each branch that finishes to an end. Write the returned value in the label.',
    examples: ['Return index', 'Not found (-1)', 'Sorted array'],
  },
  process: {
    what: 'One step of work: an assignment, a calculation or a swap.',
    use: 'The building block of every algorithm: "do this, then that".',
    how: 'Write the operation as short code in the label, e.g. "swap a[i], a[j]", and connect steps in order.',
    examples: ['i = i + 1', 'swap a[j], a[j+1]', 'mid = (lo + hi) / 2'],
  },
  decision: {
    what: 'A yes/no question that splits the path in two: an if / else.',
    use: 'Shows where the algorithm chooses what to do next, depending on the data.',
    how: 'Write the condition as a question and label the two outgoing connections "yes" and "no".',
    examples: ['a[j] > a[j+1]?', 'lo <= hi?', 'need in map?'],
  },
  loop: {
    what: 'A repeated block: a for or while loop with its condition.',
    use: 'Shows what repeats and when it stops, which decides how fast the algorithm is.',
    how: 'Connect it to the loop body ("yes") and to what comes after ("no"); connect the end of the body back to it.',
    examples: ['for i in 0..n-1', 'while lo <= hi', 'for each neighbour'],
  },
  io: {
    what: 'Reading input or producing output: user input, a file, printing a result.',
    use: 'Separates talking to the outside world from the pure logic of the algorithm.',
    how: 'Put it where data comes in or goes out, and say what is read or written.',
    examples: ['read n', 'print result', 'read file lines'],
  },
  call: {
    what: 'A call to a function, often the same function again (recursion).',
    use: 'Shows how a problem is split into smaller calls and how their answers come back.',
    how: 'Draw each call as its own node with its arguments, from the caller to the callee; send the result back with a reverse step.',
    examples: ['fib(n - 1)', 'quicksort(left)', 'dfs(neighbour)'],
  },
  variable: {
    what: 'A named value the algorithm keeps and updates, like a counter or a running total.',
    use: 'Makes the important state visible: index, pointer, best answer so far.',
    how: 'Use it for initialisation ("i = 0") or to show a value changing along a flow.',
    examples: ['i = 0', 'lo, hi', 'best = infinity'],
  },
  array: {
    what: 'An ordered list of values reached by position (index).',
    use: 'The input of most sorting and searching algorithms; show its contents to explain each step.',
    how: 'Put the values in the label, e.g. "[5, 1, 4]". In recursive algorithms, one node per sub-array.',
    examples: ['[5, 1, 4, 2]', 'nums', 'left half'],
  },
  stack: {
    what: 'A last-in, first-out (LIFO) collection: you push on top and pop from the top.',
    use: 'Drives depth-first search, undo, bracket matching, and the call stack of recursion.',
    how: 'Connect the steps that push and pop to it, and show the contents in the step notes.',
    examples: ['Call stack', 'DFS stack', 'Undo history'],
  },
  hashmap: {
    what: 'A key to value table with near-instant lookup (a set keeps keys only).',
    use: 'Trades memory for speed: remembering seen values or results turns O(n^2) or O(2^n) work into O(n).',
    how: 'Connect the steps that store and look up values; label them "put" and "get".',
    examples: ['seen = {}', 'memo', 'visited set'],
  },
  treenode: {
    what: 'One node of a tree, such as a binary search tree: a value with left and right children.',
    use: 'Explains tree algorithms: search, insert, traversals, heaps.',
    how: 'Use direction TB, put the root on top and label the connections "left" and "right".',
    examples: ['Root 8', 'Leaf 1', 'Heap node'],
  },
  vertex: {
    what: 'A point in a graph, connected to others by edges (which can have weights).',
    use: 'For graph algorithms: BFS, DFS, shortest paths, maps and networks.',
    how: 'Connect vertices with edges; put weights or distances in the connection labels.',
    examples: ['City A', 'Router', 'Page in a crawl'],
  },
  actor: {
    what: 'Someone or something outside the system that uses it: a person in a role, or another system.',
    use: 'The starting point of a use case diagram: who wants something from the system.',
    how: 'Put actors outside the system boundary and connect each one to the use cases it starts.',
    examples: ['Customer', 'Admin', 'Payment provider'],
  },
  usecase: {
    what: 'One goal an actor reaches with the system, named as a verb phrase.',
    use: 'Lists what the system does for its users, without saying how.',
    how: 'Put use cases inside a system boundary. Use a dashed arrow labelled «include» for a step that always happens, «extend» for an optional one.',
    examples: ['Place order', 'Reset password', 'Book a room'],
  },
  external: {
    what: 'A system run by someone else that you call over the internet.',
    use: 'Marks dependencies you do not control: their outages and limits affect you.',
    how: 'Put it at the edge of the diagram and connect the service that calls it.',
    examples: ['Stripe', 'Twilio', 'SendGrid', 'Google Maps API'],
  },
  box: {
    what: 'A generic element for anything that has no specific shape.',
    use: 'Keeps a diagram moving when nothing else fits; you can change its type later.',
    how: 'Give it a clear label and a comment explaining what it is.',
    examples: ['Legacy system', 'Partner process', 'Anything else'],
  },
};

export const GROUP_DOCS: Record<GroupKind, { what: string; use: string }> = {
  region: { what: 'A geographic cloud region, e.g. eu-west-1.', use: 'Shows where things physically run, for latency and data laws.' },
  vpc: { what: 'A private network in the cloud.', use: 'Shows what is reachable from the internet and what is private.' },
  zone: { what: 'An availability zone: a separate data centre inside a region.', use: 'Spreading copies across zones keeps the system up if one data centre fails.' },
  subnet: { what: 'A slice of a network, public or private.', use: 'Separates internet-facing parts from internal ones.' },
  cluster: { what: 'A group of machines managed together, e.g. a Kubernetes cluster.', use: 'Shows what runs on shared, orchestrated infrastructure.' },
  namespace: { what: 'A logical partition inside a cluster or codebase.', use: 'Groups things owned by the same team or feature.' },
  asg: { what: 'An autoscaling group: identical servers added or removed with the load.', use: 'Shows the part of the system that grows and shrinks automatically.' },
  system: { what: 'The edge of the system in a use case diagram: what is inside is built by you.', use: 'Separates the use cases (inside) from the actors (outside).' },
  group: { what: 'A generic boundary around related elements.', use: 'Use it for any logical grouping, such as a bounded context or a package.' },
};

export function docFor(kind: NodeKind): ShapeDoc {
  return SHAPE_DOCS[kind] ?? SHAPE_DOCS.box;
}
