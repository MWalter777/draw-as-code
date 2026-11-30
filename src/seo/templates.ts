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
