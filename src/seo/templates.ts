import { TEMPLATES, type Template, type TemplateCategory } from '../library/templates';

/**
 * Search-facing headings for the public template pages (/templates/<id>). Each says what a
 * person would actually look for ("saga pattern diagram"), while the in-app template name stays
 * short. A unit test makes sure every template has one, so new templates get a real heading.
 */
export const TEMPLATE_SEO_TITLES: Record<string, string> = {
  microservices: 'Microservices architecture diagram with an API gateway',
  'three-tier': '3-tier web application architecture diagram',
  'event-driven': 'Event-driven architecture diagram',
  cqrs: 'CQRS and event sourcing diagram',
  serverless: 'Serverless architecture diagram: CDN and serverless API',
  cicd: 'CI/CD pipeline diagram',
  autoscaling: 'Autoscaling web tier diagram',
  'read-replica': 'Database primary and read replica diagram',
  'multi-region': 'Multi-region failover architecture diagram',
  'cache-aside': 'Cache-aside pattern diagram with Redis',
  sharding: 'Database sharding diagram',
  saga: 'Saga pattern diagram (orchestration)',
  oauth: 'OAuth 2.0 and OpenID Connect login flow diagram',
  kubernetes: 'Kubernetes ingress and autoscaling (HPA) diagram',
  'video-pipeline': 'Video upload and transcoding pipeline diagram',
  'cdc-search': 'Change data capture (CDC) to search index diagram',
  chat: 'Real-time chat architecture diagram with WebSockets',
  'blue-green': 'Blue/green deployment diagram',
  'url-shortener': 'URL shortener system design diagram',
  'tls-handshake': 'TLS 1.3 handshake diagram',
  'envelope-encryption': 'Envelope encryption diagram with a KMS',
  'e2e-messaging': 'End-to-end encrypted chat diagram',
  'code-signing': 'Code signing and digital signature diagram',
  'password-hashing': 'Password hashing and salting diagram',
  observer: 'Observer pattern diagram',
  strategy: 'Strategy pattern diagram',
  decorator: 'Decorator pattern diagram',
  adapter: 'Adapter pattern diagram',
  'chain-of-responsibility': 'Chain of responsibility pattern diagram',
  'circuit-breaker': 'Circuit breaker pattern diagram',
  outbox: 'Transactional outbox pattern diagram',
  'request-in-code': 'How an HTTP request flows through code: diagram',
  'classes-objects': 'Classes vs objects vs enums diagram',
  'order-state-machine': 'Order state machine diagram',
  'bubble-sort': 'Bubble sort algorithm, animated step by step',
  'usecase-shop': 'Online shop use case diagram (UML)',
  'bpmn-order': 'Order fulfilment BPMN diagram (pools, lanes, gateways)',
  'bpmn-loan': 'Loan approval BPMN process diagram',
  'swimlane-onboarding': 'Employee onboarding swimlane diagram',
  'swimlane-support': 'Support ticket swimlane diagram',
  'process-procure-to-pay': 'Procure-to-pay process map',
  'process-hiring': 'Hiring process map',
  'workflow-content': 'Content approval workflow diagram',
  'workflow-expense': 'Expense approval workflow diagram',
  'flowchart-password-reset': 'Password reset flowchart',
  'flowchart-wifi': 'Wi-Fi troubleshooting flowchart',
  'erd-ecommerce': 'E-commerce ER diagram (entity relationship)',
  'erd-university': 'University ER diagram (entity relationship)',
  'schema-blog': 'Blog database schema diagram (PostgreSQL)',
  'schema-saas': 'Multi-tenant SaaS database schema',
  'relational-library': 'Library relational model diagram',
  'relational-clinic': 'Clinic relational database model',
  'datamodel-crm': 'CRM data model diagram',
  'datamodel-star': 'Star schema data model (data warehouse)',
  'dfd-online-order': 'Online order data flow diagram (DFD)',
  'dfd-payroll': 'Payroll data flow diagram (DFD)',
  'network-office': 'Small office network diagram',
  'network-datacenter': 'Data center network diagram',
  'cloud-aws-vpc': 'AWS VPC architecture diagram (public and private subnets)',
  'cloud-hybrid': 'Hybrid cloud diagram with site-to-site VPN',
  'docker-compose': 'Docker Compose architecture diagram',
  'docker-build-run': 'Docker build, push and run diagram',
  'k8s-cluster': 'Kubernetes cluster architecture diagram',
  'cicd-monorepo': 'Monorepo CI/CD pipeline diagram',
  'canary-release': 'Canary release deployment pipeline diagram',
  gitflow: 'Gitflow branching strategy diagram',
  'uml-class-library': 'UML class diagram example: library system',
  'uml-activity-checkout': 'UML activity diagram example: checkout',
  'usecase-atm': 'ATM use case diagram (UML)',
  'usecase-booking': 'Hotel booking use case diagram (UML)',
  'insertion-sort': 'Insertion sort algorithm, animated step by step',
  quicksort: 'Quicksort algorithm diagram: partition and recursion',
  'merge-sort': 'Merge sort algorithm diagram: split and merge',
  'binary-search': 'Binary search algorithm flowchart',
  'binary-search-tree': 'Binary search tree: search, insert and minimum',
  'tree-traversal': 'Tree traversal: pre-order, in-order and post-order',
  bfs: 'Breadth-first search (BFS) graph traversal, animated',
  dfs: 'Depth-first search (DFS) graph traversal, animated',
  dijkstra: "Dijkstra's shortest path algorithm, step by step",
  'fibonacci-memo': 'Recursion and memoization: Fibonacci call tree',
  'two-sum': 'Two Sum with a hash map: algorithm walkthrough',
};

export const templateSeoTitle = (t: Pick<Template, 'id' | 'name'>) => TEMPLATE_SEO_TITLES[t.id] ?? `${t.name} diagram`;

export const templatePath = (id: string) => `/templates/${id}`;

/** Other templates in the same category first, then the rest, for "related" links. */
export function relatedTemplates(t: Template, n = 4): Template[] {
  const same = TEMPLATES.filter((x) => x.category === t.category && x.id !== t.id);
  const rest = TEMPLATES.filter((x) => x.category !== t.category);
  return [...same, ...rest].slice(0, n);
}

/** URL-safe anchor for a category heading on /templates. */
export const categoryAnchor = (c: TemplateCategory) => c.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
