import type { GroupKind, NodeKind } from '../model/types';

export type Category = 'client' | 'edge' | 'compute' | 'data' | 'messaging' | 'ops' | 'security' | 'code' | 'algorithm' | 'usecase' | 'external';

export interface ShapeDef {
  kind: NodeKind;
  title: string;
  category: Category;
  icon: string; // lucide icon name
  aliases: string[];
  /** Words that hint at this kind when importing from other tools. */
  keywords: string[];
}

export const CATEGORY_META: Record<Category, { title: string; color: string; color2: string }> = {
  client: { title: 'Clients', color: '#0ea5e9', color2: '#38bdf8' },
  edge: { title: 'Edge & Networking', color: '#8b5cf6', color2: '#a78bfa' },
  compute: { title: 'Compute', color: '#6366f1', color2: '#818cf8' },
  data: { title: 'Data', color: '#10b981', color2: '#34d399' },
  messaging: { title: 'Messaging', color: '#f59e0b', color2: '#fbbf24' },
  ops: { title: 'Ops & Security', color: '#f43f5e', color2: '#fb7185' },
  security: { title: 'Crypto & Secrets', color: '#d946ef', color2: '#e879f9' },
  code: { title: 'Code / Design patterns', color: '#0d9488', color2: '#2dd4bf' },
  algorithm: { title: 'Algorithms & flowcharts', color: '#ea580c', color2: '#fb923c' },
  usecase: { title: 'Use cases (UML)', color: '#2563eb', color2: '#60a5fa' },
  external: { title: 'External', color: '#64748b', color2: '#94a3b8' },
};

export const SHAPES: ShapeDef[] = [
  { kind: 'browser', title: 'Web client', category: 'client', icon: 'AppWindow', aliases: ['client', 'web', 'frontend', 'spa'], keywords: ['browser', 'client', 'frontend', 'web app', 'webapp', 'spa', 'desktop', 'react', 'angular', 'vue'] },
  { kind: 'mobile', title: 'Mobile app', category: 'client', icon: 'Smartphone', aliases: ['app', 'ios', 'android'], keywords: ['mobile', 'ios', 'android', 'phone'] },
  { kind: 'user', title: 'User', category: 'client', icon: 'User', aliases: ['person'], keywords: ['user', 'customer', 'person', 'admin'] },

  { kind: 'dns', title: 'DNS', category: 'edge', icon: 'Signpost', aliases: [], keywords: ['dns', 'route 53', 'route53', 'route_53'] },
  { kind: 'cdn', title: 'CDN', category: 'edge', icon: 'Globe', aliases: ['edge'], keywords: ['cdn', 'cloudfront', 'akamai', 'fastly', 'cloudflare'] },
  { kind: 'firewall', title: 'Firewall / WAF', category: 'edge', icon: 'ShieldCheck', aliases: ['waf', 'fw'], keywords: ['firewall', 'waf', 'shield'] },
  { kind: 'loadbalancer', title: 'Load balancer', category: 'edge', icon: 'Split', aliases: ['lb', 'alb', 'nlb', 'elb'], keywords: ['load balancer', 'loadbalancer', 'load_balancer', 'load_balancing', 'alb', 'nlb', 'elb', 'nginx', 'haproxy', 'balancer', 'ingress', 'lb'] },
  { kind: 'gateway', title: 'API gateway', category: 'edge', icon: 'Router', aliases: ['gw', 'apigw', 'api'], keywords: ['gateway', 'api_gateway', 'apigateway', 'kong', 'proxy', 'bff'] },

  { kind: 'service', title: 'Microservice', category: 'compute', icon: 'Box', aliases: ['svc', 'microservice', 'ms'], keywords: ['service', 'api', 'microservice', 'backend', 'svc'] },
  { kind: 'function', title: 'Function', category: 'compute', icon: 'SquareFunction', aliases: ['fn', 'lambda', 'serverless'], keywords: ['lambda', 'function', 'serverless', 'faas'] },
  { kind: 'container', title: 'Container', category: 'compute', icon: 'Container', aliases: ['pod', 'docker'], keywords: ['container', 'docker', 'pod', 'ecs', 'fargate', 'task'] },
  { kind: 'worker', title: 'Worker / job', category: 'compute', icon: 'Cog', aliases: ['job', 'cron', 'consumer'], keywords: ['worker', 'job', 'cron', 'consumer', 'batch', 'scheduler'] },
  { kind: 'server', title: 'Server / VM', category: 'compute', icon: 'Server', aliases: ['vm', 'host', 'instance', 'ec2'], keywords: ['server', 'vm', 'ec2', 'instance', 'host', 'compute_engine', 'virtual machine'] },

  { kind: 'database', title: 'SQL database', category: 'data', icon: 'Database', aliases: ['db', 'sql', 'rds'], keywords: ['database', 'db', 'sql', 'postgres', 'postgresql', 'mysql', 'rds', 'aurora', 'oracle', 'mariadb', 'sqlserver', 'cylinder'] },
  { kind: 'nosql', title: 'NoSQL store', category: 'data', icon: 'DatabaseZap', aliases: ['document', 'mongo', 'dynamo'], keywords: ['nosql', 'mongo', 'mongodb', 'dynamodb', 'dynamo', 'cassandra', 'cosmos', 'firestore', 'couch'] },
  { kind: 'cache', title: 'Cache', category: 'data', icon: 'Zap', aliases: ['redis', 'memcached'], keywords: ['cache', 'redis', 'memcache', 'memcached', 'elasticache'] },
  { kind: 'storage', title: 'Object storage', category: 'data', icon: 'HardDrive', aliases: ['s3', 'bucket', 'blob'], keywords: ['storage', 's3', 'bucket', 'blob', 'simple_storage', 'files', 'gcs'] },
  { kind: 'table', title: 'Table', category: 'data', icon: 'Table2', aliases: ['tbl'], keywords: ['table'] },
  { kind: 'file', title: 'File / document', category: 'data', icon: 'FileText', aliases: ['doc', 'document'], keywords: ['file', 'csv', 'spreadsheet'] },
  { kind: 'search', title: 'Search index', category: 'data', icon: 'Search', aliases: ['es', 'elastic'], keywords: ['search', 'elasticsearch', 'opensearch', 'solr', 'algolia'] },

  { kind: 'queue', title: 'Queue', category: 'messaging', icon: 'Inbox', aliases: ['q', 'sqs', 'mq'], keywords: ['queue', 'sqs', 'rabbitmq', 'rabbit', 'mq', 'activemq'] },
  { kind: 'topic', title: 'Topic / stream', category: 'messaging', icon: 'Radio', aliases: ['stream', 'kafka', 'bus', 'pubsub'], keywords: ['topic', 'kafka', 'stream', 'kinesis', 'sns', 'pubsub', 'event bus', 'eventbridge', 'event_bus', 'nats', 'pulsar'] },

  { kind: 'monitoring', title: 'Monitoring', category: 'ops', icon: 'Activity', aliases: ['metrics', 'logs', 'observability'], keywords: ['monitoring', 'metrics', 'prometheus', 'grafana', 'cloudwatch', 'datadog', 'logs', 'observability'] },
  { kind: 'auth', title: 'Auth / identity', category: 'ops', icon: 'KeyRound', aliases: ['idp', 'iam', 'oauth'], keywords: ['auth', 'identity', 'oauth', 'cognito', 'keycloak', 'okta', 'iam', 'sso', 'login'] },

  { kind: 'kms', title: 'Key management (KMS/HSM)', category: 'security', icon: 'Vault', aliases: ['hsm', 'keyvault', 'key'], keywords: ['kms', 'hsm', 'key vault', 'keyvault', 'key management'] },
  { kind: 'certificate', title: 'Certificate / CA', category: 'security', icon: 'FileBadge', aliases: ['cert', 'ca', 'pki'], keywords: ['certificate', 'pki', 'x509'] },
  { kind: 'secret', title: 'Secret / key', category: 'security', icon: 'FileKey', aliases: ['secrets', 'keypair'], keywords: ['secrets manager', 'private key', 'public key', 'keypair'] },
  { kind: 'class', title: 'Class', category: 'code', icon: 'Braces', aliases: ['impl'], keywords: ['class'] },
  { kind: 'interface', title: 'Interface / abstract', category: 'code', icon: 'Component', aliases: ['abstract', 'protocol', 'contract'], keywords: ['interface', 'abstract class'] },
  { kind: 'object', title: 'Object / instance', category: 'code', icon: 'Shapes', aliases: ['instance', 'obj', 'singleton'], keywords: ['instance', 'singleton'] },
  { kind: 'enum', title: 'Enum', category: 'code', icon: 'ListOrdered', aliases: ['enumeration'], keywords: ['enum', 'enumeration'] },
  { kind: 'method', title: 'Method / function', category: 'code', icon: 'Parentheses', aliases: ['func', 'procedure', 'handler'], keywords: ['method', 'procedure'] },
  { kind: 'record', title: 'Data object (DTO / struct)', category: 'code', icon: 'Brackets', aliases: ['struct', 'dto', 'model', 'entity', 'type'], keywords: ['dto', 'struct', 'entity'] },
  { kind: 'module', title: 'Module / component', category: 'code', icon: 'Puzzle', aliases: ['component', 'lib', 'plugin'], keywords: ['module'] },
  { kind: 'package', title: 'Package / library', category: 'code', icon: 'Package', aliases: ['pkg', 'library', 'dependency'], keywords: ['package', 'npm package', 'library'] },
  { kind: 'caller', title: 'Client code / caller', category: 'code', icon: 'SquareCode', aliases: ['code'], keywords: ['caller', 'client code'] },
  { kind: 'event', title: 'Event / message', category: 'code', icon: 'Bell', aliases: ['message', 'msg', 'command'], keywords: ['domain event'] },
  { kind: 'state', title: 'State', category: 'code', icon: 'CircleDot', aliases: ['status', 'step'], keywords: ['state machine'] },
  { kind: 'endpoint', title: 'API endpoint / route', category: 'code', icon: 'Webhook', aliases: ['route', 'url', 'webhook'], keywords: ['endpoint', 'webhook', 'route handler'] },
  { kind: 'start', title: 'Start', category: 'algorithm', icon: 'Play', aliases: ['begin', 'terminal'], keywords: [] },
  { kind: 'end', title: 'End / return', category: 'algorithm', icon: 'Flag', aliases: ['stop', 'finish', 'return'], keywords: [] },
  { kind: 'process', title: 'Step / process', category: 'algorithm', icon: 'RectangleHorizontal', aliases: ['action', 'assign', 'compute', 'do'], keywords: [] },
  { kind: 'decision', title: 'Decision (if / else)', category: 'algorithm', icon: 'GitBranch', aliases: ['if', 'condition', 'branch', 'else'], keywords: ['decision'] },
  { kind: 'loop', title: 'Loop (for / while)', category: 'algorithm', icon: 'Repeat', aliases: ['while', 'for', 'foreach', 'repeat'], keywords: ['while loop', 'for loop'] },
  { kind: 'io', title: 'Input / output', category: 'algorithm', icon: 'ArrowLeftRight', aliases: ['input', 'output', 'print', 'read'], keywords: [] },
  { kind: 'call', title: 'Function call / recursion', category: 'algorithm', icon: 'CornerDownRight', aliases: ['recursion', 'recurse', 'subroutine', 'invoke'], keywords: ['recursive call'] },
  { kind: 'variable', title: 'Variable', category: 'algorithm', icon: 'Variable', aliases: ['var', 'let', 'const'], keywords: [] },
  { kind: 'array', title: 'Array / list', category: 'algorithm', icon: 'Columns3', aliases: ['list', 'vector', 'arr'], keywords: ['array'] },
  { kind: 'stack', title: 'Stack (LIFO)', category: 'algorithm', icon: 'SquareStack', aliases: ['lifo', 'callstack'], keywords: ['call stack'] },
  { kind: 'hashmap', title: 'Hash map / set', category: 'algorithm', icon: 'Hash', aliases: ['map', 'dict', 'hashtable', 'set'], keywords: ['hash map', 'hashmap', 'hash table', 'dictionary'] },
  { kind: 'treenode', title: 'Tree node', category: 'algorithm', icon: 'GitFork', aliases: ['tree', 'leaf', 'root'], keywords: ['tree node', 'binary tree'] },
  { kind: 'vertex', title: 'Graph vertex', category: 'algorithm', icon: 'Circle', aliases: ['vert', 'graphnode'], keywords: ['vertex'] },
  { kind: 'actor', title: 'Actor', category: 'usecase', icon: 'PersonStanding', aliases: ['role', 'stakeholder'], keywords: ['actor', 'stakeholder'] },
  { kind: 'usecase', title: 'Use case', category: 'usecase', icon: 'Target', aliases: ['uc', 'goal'], keywords: ['use case', 'usecase'] },

  { kind: 'external', title: 'External API', category: 'external', icon: 'Cloud', aliases: ['ext', 'thirdparty', 'saas'], keywords: ['external', 'third party', '3rd party', 'stripe', 'twilio', 'saas', 'partner'] },
  { kind: 'box', title: 'Generic box', category: 'external', icon: 'Square', aliases: ['node', 'generic'], keywords: [] },
];

export interface GroupDef { kind: GroupKind; title: string; color: string; aliases: string[] }

export const GROUPS: GroupDef[] = [
  { kind: 'region', title: 'Region', color: '#0ea5e9', aliases: [] },
  { kind: 'vpc', title: 'VPC / network', color: '#8b5cf6', aliases: ['vnet', 'network'] },
  { kind: 'zone', title: 'Availability zone', color: '#14b8a6', aliases: ['az'] },
  { kind: 'subnet', title: 'Subnet', color: '#a855f7', aliases: [] },
  { kind: 'cluster', title: 'Cluster', color: '#6366f1', aliases: ['k8s', 'kubernetes', 'eks', 'gke', 'aks'] },
  { kind: 'namespace', title: 'Namespace', color: '#3b82f6', aliases: ['ns'] },
  { kind: 'asg', title: 'Autoscaling group', color: '#f59e0b', aliases: ['autoscaling', 'scaleset'] },
  { kind: 'system', title: 'System boundary', color: '#2563eb', aliases: ['boundary'] },
  { kind: 'group', title: 'Group', color: '#64748b', aliases: ['box'] },
];

export const SHAPE_BY_KIND = new Map<NodeKind, ShapeDef>(SHAPES.map((s) => [s.kind, s]));
export const GROUP_BY_KIND = new Map<GroupKind, GroupDef>(GROUPS.map((g) => [g.kind, g]));

const nodeKeyword = new Map<string, NodeKind>();
for (const s of SHAPES) {
  nodeKeyword.set(s.kind, s.kind);
  for (const a of s.aliases) nodeKeyword.set(a, s.kind);
}
const groupKeyword = new Map<string, GroupKind>();
for (const g of GROUPS) {
  groupKeyword.set(g.kind, g.kind);
  for (const a of g.aliases) groupKeyword.set(a, g.kind);
}

/** Resolve a DSL keyword (kind or alias) to a node kind. */
export function resolveNodeKind(word: string): NodeKind | undefined {
  return nodeKeyword.get(word.toLowerCase());
}

export function resolveGroupKind(word: string): GroupKind | undefined {
  return groupKeyword.get(word.toLowerCase());
}

export function shapeOf(kind: NodeKind): ShapeDef {
  return SHAPE_BY_KIND.get(kind) ?? SHAPE_BY_KIND.get('box')!;
}

export function nodeColor(kind: NodeKind, override?: string): { c1: string; c2: string } {
  if (override) return { c1: override, c2: override };
  const m = CATEGORY_META[shapeOf(kind).category];
  return { c1: m.color, c2: m.color2 };
}

/**
 * Guess a node kind from free text such as a label, a draw.io style or a Mermaid label.
 * Longer keywords are matched first so "load balancer" wins over "lb".
 */
const keywordList: [string, NodeKind][] = SHAPES.flatMap((s) => s.keywords.map((k) => [k, s.kind] as [string, NodeKind])).sort(
  (a, b) => b[0].length - a[0].length,
);
const regexCache = new Map<string, RegExp>();
function keywordRegex(k: string): RegExp {
  let re = regexCache.get(k);
  if (!re) {
    const needle = k.toLowerCase().replace(/[^a-z0-9_ ]+/g, ' ').replace(/[ _]/g, '[ _]');
    re = new RegExp(`[ _]${needle}(?:e?s)?(?=[ _0-9])`);
    regexCache.set(k, re);
  }
  return re;
}
export function inferKind(text: string, fallback: NodeKind = 'box'): NodeKind {
  const t = ` ${text.toLowerCase().replace(/[^a-z0-9_ ]+/g, ' ')} `;
  for (const [k, kind] of keywordList) {
    // Whole words only ("adminer" is not "admin"); a trailing 's' or digits still match ("databases", "redis7").
    if (keywordRegex(k).test(t)) return kind;
  }
  return fallback;
}
