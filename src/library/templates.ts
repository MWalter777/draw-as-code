import { MORE_TEMPLATES } from './templates-more';
import { CRYPTO_TEMPLATES, PATTERN_TEMPLATES } from './templates-patterns';
import { CODE_TEMPLATES } from './templates-code';

export type TemplateCategory = 'Architecture' | 'Scaling & HA' | 'Data' | 'Messaging' | 'Security' | 'Cryptography' | 'Design patterns' | 'Code & classes' | 'DevOps';
export const TEMPLATE_CATEGORIES: TemplateCategory[] = ['Architecture', 'Scaling & HA', 'Data', 'Messaging', 'Security', 'Cryptography', 'Design patterns', 'Code & classes', 'DevOps'];

export interface Template { id: string; name: string; category: TemplateCategory; description: string; dsl: string }

const BASE_TEMPLATES: Template[] = [
  {
    id: 'microservices',
    category: 'Architecture',
    name: 'Microservices + API gateway',
    description: 'Clients, gateway, auth, domain services with their own stores, and an event bus.',
    dsl: `title "Microservices platform"
direction LR

browser web "Web App"
mobile app "Mobile App"
cdn edge "CDN"
cluster k8s "Kubernetes cluster" {
  gateway gw "API Gateway"
  auth idp "Auth Service"
  namespace domain "Domain services" {
    service orders "Orders"
    service catalog "Catalog"
    service payments "Payments"
  }
  worker notifier "Notifier"
}
database orders_db "Orders DB"
nosql catalog_db "Catalog Store"
cache redis "Redis Cache"
topic bus "Event Bus"
external stripe "Stripe"

web -> edge : HTTPS
app -> gw : HTTPS
edge -> gw
gw -> idp : verify JWT
gw -> orders
gw -> catalog
orders -> orders_db : SQL
catalog -> catalog_db
catalog -> redis
orders -> payments : gRPC
payments -> stripe : charge
orders ~> bus : OrderPlaced
bus ~> notifier

flow "Place an order" color=#22c55e {
  web -> edge "POST /orders"
  edge -> gw
  gw -> idp "verify"
  gw <- idp "ok"
  gw -> orders
  orders -> orders_db "INSERT"
  orders -> payments "charge"
  payments -> stripe "$42.00"
  payments <- stripe "paid"
  orders <- payments
  orders ~> bus "OrderPlaced"
  & gw <- orders "201"
  bus -> notifier "email"
}

flow "Browse catalog" color=#0ea5e9 {
  app -> gw "GET /products"
  gw -> catalog
  catalog -> redis "cache?"
  catalog <- redis "miss"
  catalog -> catalog_db "query"
  catalog <- catalog_db
  gw <- catalog "200"
  app <- gw
}
`,
  },
  {
    id: 'three-tier',
    category: 'Architecture',
    name: '3-tier web app',
    description: 'DNS, load balancer, an autoscaling app tier and a primary database with read replicas.',
    dsl: `title "3-tier web application"
direction LR

user visitor "Visitor"
dns dns "DNS"
region aws "us-east-1" {
  firewall waf "WAF"
  loadbalancer alb "Load Balancer"
  asg web_tier "App tier (autoscaling)" {
    server app1 "App server 1"
    server app2 "App server 2"
    server app3 "App server 3"
  }
  subnet data "Private data subnet" {
    database primary "Primary DB"
    database replica1 "Read replica 1"
    database replica2 "Read replica 2"
  }
  cache sessions "Session cache"
}

visitor -> dns : resolve
visitor -> waf : HTTPS
waf -> alb
alb -> app1
alb -> app2
alb -> app3
app1 -> primary : writes
app2 -> replica1 : reads
app3 -> replica2 : reads
app1 -> sessions
primary ~> replica1 : replication
primary ~> replica2 : replication

flow "Round-robin requests" color=#6366f1 {
  visitor -> dns "lookup shop.com"
  visitor <- dns "203.0.113.7"
  visitor -> waf "GET /"
  waf -> alb
  alb -> app1 "req 1"
  & alb -> app2 "req 2"
  & alb -> app3 "req 3"
  app1 -> primary "write"
  & app2 -> replica1 "read"
  & app3 -> replica2 "read"
  app1 -> sessions "load session"
  app1 <- sessions "cart"
  alb <- app1 "200 OK"
  visitor <- waf "HTML"
}

flow "Replication" color=#f59e0b {
  app1 -> primary "UPDATE"
  primary -> replica1, replica2 "WAL"
}
`,
  },
  {
    id: 'event-driven',
    category: 'Messaging',
    name: 'Event-driven pipeline',
    description: 'Producers publish to Kafka; consumers fan out into analytics, search and storage.',
    dsl: `title "Event-driven pipeline"
direction LR

mobile app "Mobile App"
service ingest "Ingest API"
topic kafka "Kafka: events"
cluster consumers "Consumer group" {
  worker enrich "Enricher"
  worker indexer "Indexer"
  worker archiver "Archiver"
}
search es "Search Index"
storage lake "Data Lake (S3)"
database warehouse "Warehouse"
monitoring metrics "Metrics"

app -> ingest : events
ingest ~> kafka : produce
kafka ~> enrich
kafka ~> indexer
kafka ~> archiver
enrich -> warehouse
indexer -> es
archiver -> lake
ingest -> metrics

flow "Event fan-out" color=#f59e0b {
  app -> ingest "click"
  ingest -> kafka "produce"
  kafka -> enrich, indexer, archiver "consume"
  enrich -> warehouse "row"
  & indexer -> es "doc"
  & archiver -> lake "parquet"
}

flow "Health metrics" color=#10b981 {
  app -> ingest "batch of events"
  ingest -> metrics "events/sec, lag"
}
`,
  },
  {
    id: 'cqrs',
    category: 'Data',
    name: 'CQRS + event sourcing',
    description: 'Commands append to an event store; projections build read models for queries.',
    dsl: `title "CQRS with event sourcing"
direction LR

browser ui "Client"
gateway api "API"
group write "Write side" {
  service commands "Command handler"
  database events "Event store"
}
topic stream "Event stream"
group read "Read side" {
  worker projector "Projector"
  nosql views "Read models"
  service queries "Query handler"
}

ui -> api
api -> commands : command
commands -> events : append
events ~> stream
stream ~> projector
projector -> views : upsert
api -> queries : query
queries -> views

flow "Command" color=#f43f5e {
  ui -> api "PlaceOrder"
  api -> commands
  commands -> events "OrderPlaced v7"
  events -> stream
  stream -> projector
  projector -> views "update view"
}

flow "Query" color=#0ea5e9 {
  ui -> api "GET /orders/7"
  api -> queries
  queries -> views
  queries <- views "view"
  api <- queries
  ui <- api "200"
}
`,
  },
  {
    id: 'serverless',
    category: 'Architecture',
    name: 'CDN + serverless API',
    description: 'Static site on a CDN backed by object storage, with a serverless API behind a gateway.',
    dsl: `title "Static site + serverless API"
direction LR

browser browser "Browser"
dns dns "DNS"
cdn cdn "CDN" comment="Keeps copies of the site close to users, so pages load fast"
storage site "Static site bucket" comment="Holds the HTML, JS and images; no server needed"
gateway apigw "API Gateway" comment="Front door for the API: checks the login token, then calls a function"
region cloud "Cloud region" {
  function fn_get "getItems()" comment="Runs only when called; you pay per request"
  function fn_put "putItem()"
  nosql table "Items table" comment="Key-value store that scales without managing servers"
  auth cognito "User pool"
}

browser -> dns
browser -> cdn : HTTPS
cdn -> site : origin
browser -> apigw : fetch
apigw -> cognito : authorize
apigw -> fn_get
apigw -> fn_put
fn_get -> table
fn_put -> table

flow "Page load" color=#8b5cf6 {
  browser -> dns "where is shop.com?" note="First the browser asks DNS which server answers for shop.com"
  browser <- dns "CDN edge IP" note="DNS replies with the address of the nearest CDN edge"
  browser -> cdn "GET /index.html" note="The browser asks the CDN for the page"
  cdn -> site "miss" note="The CDN has no copy yet, so it fetches it from the storage bucket"
  cdn <- site
  browser <- cdn "200 (cached)" note="The page arrives; the CDN keeps a copy for the next visitor"
  browser -> apigw "GET /items" note="The page's JavaScript calls the API for data"
  apigw -> cognito
  apigw -> fn_get
  fn_get -> table "scan"
  fn_get <- table
  browser <- apigw "JSON" note="The items come back as JSON and the page renders them"
}

flow "Save an item" color=#22c55e {
  browser -> apigw "POST /items"
  apigw -> cognito "check token"
  apigw <- cognito "valid"
  apigw -> fn_put "invoke"
  fn_put -> table "put"
  fn_put <- table "ok"
  apigw <- fn_put
  browser <- apigw "201 Created"
}
`,
  },
  {
    id: 'cicd',
    category: 'DevOps',
    name: 'CI/CD pipeline',
    description: 'Push to deploy: build, test, scan, publish an image and roll out to staging and prod.',
    dsl: `title "CI/CD pipeline"
direction LR

user dev "Developer"
external repo "Git repository"
group ci "CI runner" {
  worker build "Build"
  worker test "Unit + integration tests"
  firewall scan "Security scan"
}
storage registry "Container registry"
cluster staging "Staging" {
  container stg "App (staging)"
}
cluster prod "Production" {
  container prd "App (prod)"
}
monitoring obs "Monitoring"

dev -> repo : git push
repo ~> build : webhook
build -> test
test -> scan
scan -> registry : push image
registry -> stg : deploy
stg => prd : promote
prd -> obs : metrics

flow "Release" color=#10b981 {
  dev -> repo "push"
  repo -> build "webhook"
  build -> test
  test -> scan
  scan -> registry "image:1.4.2"
  registry -> stg "deploy"
  stg -> prd "promote" 1500ms
  prd -> obs "healthy"
}
`,
  },
];

export const TEMPLATES: Template[] = [...BASE_TEMPLATES, ...MORE_TEMPLATES, ...CRYPTO_TEMPLATES, ...PATTERN_TEMPLATES, ...CODE_TEMPLATES];
