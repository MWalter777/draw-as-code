import { MORE_TEMPLATES } from './templates-more';
import { CRYPTO_TEMPLATES, PATTERN_TEMPLATES } from './templates-patterns';
import { CODE_TEMPLATES } from './templates-code';
import { ALGORITHM_TEMPLATES } from './templates-algorithms';
import { USECASE_TEMPLATES } from './templates-usecases';
import { BUSINESS_TEMPLATES } from './templates-business';
import { DATA_MODEL_TEMPLATES } from './templates-data';
import { INFRA_TEMPLATES } from './templates-infra';

export type TemplateCategory = 'Architecture' | 'Scaling & HA' | 'Networks & cloud' | 'Data' | 'Databases & ERD' | 'Messaging' | 'Security' | 'Cryptography' | 'Design patterns' | 'Code & classes' | 'UML' | 'Flowcharts' | 'Algorithms' | 'Business' | 'DevOps';
export const TEMPLATE_CATEGORIES: TemplateCategory[] = ['Architecture', 'Scaling & HA', 'Networks & cloud', 'Data', 'Databases & ERD', 'Messaging', 'Security', 'Cryptography', 'Design patterns', 'Code & classes', 'UML', 'Flowcharts', 'Algorithms', 'Business', 'DevOps'];

export interface Template { id: string; name: string; category: TemplateCategory; description: string; dsl: string }

const BASE_TEMPLATES: Template[] = [
  {
    id: 'microservices',
    category: 'Architecture',
    name: 'Microservices + API gateway',
    description: 'Clients, gateway, auth, domain services with their own stores, and an event bus.',
    dsl: `title "Microservices platform"
direction LR

browser web "Web App" comment="The website customers use to browse and buy"
mobile app "Mobile App" comment="The phone app; it talks to the same API as the website"
cdn edge "CDN" comment="Serves images and scripts from servers close to the user"
cluster k8s "Kubernetes cluster" {
  gateway gw "API Gateway" comment="Single front door: checks the login token and routes each call"
  auth idp "Auth Service" comment="Signs users in and verifies their tokens (JWT)"
  namespace domain "Domain services" {
    service orders "Orders" comment="Owns orders: creating them, their status and history"
    service catalog "Catalog" comment="Owns the product list, prices and descriptions"
    service payments "Payments" comment="Takes the money by talking to Stripe"
  }
  worker notifier "Notifier" comment="Sends emails and push messages in the background"
}
database orders_db "Orders DB" comment="Only the Orders service may read or write this database"
nosql catalog_db "Catalog Store" comment="Flexible document store for product data"
cache redis "Redis Cache" comment="Keeps hot catalog data in memory for fast pages"
topic bus "Event Bus" comment="Carries events like OrderPlaced to whoever is interested"
external stripe "Stripe" comment="External payment provider: we never store card numbers"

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

user visitor "Visitor" comment="Someone opening the website"
dns dns "DNS" comment="Turns the site name into the load balancer address"
region aws "us-east-1" {
  firewall waf "WAF" comment="Blocks attacks such as SQL injection before they reach the app"
  loadbalancer alb "Load Balancer" comment="Spreads visitors over the healthy app servers"
  asg web_tier "App tier (autoscaling)" {
    server app1 "App server 1" comment="Identical copy of the app; any of them can answer"
    server app2 "App server 2" comment="Identical copy of the app; any of them can answer"
    server app3 "App server 3" comment="Identical copy of the app; any of them can answer"
  }
  subnet data "Private data subnet" {
    database primary "Primary DB" comment="The only database that accepts writes"
    database replica1 "Read replica 1" comment="Read-only copy that takes load off the primary"
    database replica2 "Read replica 2" comment="Read-only copy that takes load off the primary"
  }
  cache sessions "Session cache" comment="Shared login sessions, so any server can serve any user"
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

mobile app "Mobile App" comment="Sends what users do (clicks, views) as events"
service ingest "Ingest API" comment="Accepts events quickly and puts them on Kafka"
topic kafka "Kafka: events" comment="Durable log of events that many consumers read at their own pace"
cluster consumers "Consumer group" {
  worker enrich "Enricher" comment="Adds extra data (location, device) to each event"
  worker indexer "Indexer" comment="Makes events searchable"
  worker archiver "Archiver" comment="Copies every event to cheap long-term storage"
}
search es "Search Index" comment="Answers search queries over recent events"
storage lake "Data Lake (S3)" comment="Raw history of all events, kept for years"
database warehouse "Warehouse" comment="Clean tables for reports and dashboards"
monitoring metrics "Metrics" comment="Watches lag and errors in the pipeline"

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

browser ui "Client" comment="Sends commands (change something) and queries (show me)"
gateway api "API" comment="Sends commands one way and queries the other"
group write "Write side" {
  service commands "Command handler" comment="Checks business rules and records what happened as events"
  database events "Event store" comment="Append-only history: the source of truth"
}
topic stream "Event stream" comment="Publishes each new event to the projectors"
group read "Read side" {
  worker projector "Projector" comment="Turns events into ready-to-read views"
  nosql views "Read models" comment="Denormalised data shaped for each screen"
  service queries "Query handler" comment="Reads the views only; never touches the event store"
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

browser browser "Browser" comment="Loads the website, then calls the API from JavaScript"
dns dns "DNS" comment="Turns shop.com into the address of the nearest CDN edge"
cdn cdn "CDN" comment="Keeps copies of the site close to users, so pages load fast"
storage site "Static site bucket" comment="Holds the HTML, JS and images; no server needed"
gateway apigw "API Gateway" comment="Front door for the API: checks the login token, then calls a function"
region cloud "Cloud region" {
  function fn_get "getItems()" comment="Runs only when called; you pay per request"
  function fn_put "putItem()" comment="Saves an item; scales to zero when nobody writes"
  nosql table "Items table" comment="Key-value store that scales without managing servers"
  auth cognito "User pool" comment="Signs users in and issues the tokens the gateway checks"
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

user dev "Developer" comment="Pushes code; everything after this is automatic"
external repo "Git repository" comment="Where the code lives; a push starts the pipeline"
group ci "CI runner" {
  worker build "Build" comment="Compiles the code and builds a container image"
  worker test "Unit + integration tests" comment="Runs automated tests; a failure stops the release"
  firewall scan "Security scan" comment="Looks for known vulnerabilities in code and dependencies"
}
storage registry "Container registry" comment="Stores the tested image so every environment runs the same one"
cluster staging "Staging" {
  container stg "App (staging)" comment="A copy of production for a final check"
}
cluster prod "Production" {
  container prd "App (prod)" comment="The live app real users see"
}
monitoring obs "Monitoring" comment="Watches errors after the release, so a bad one can be rolled back"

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

export const TEMPLATES: Template[] = [...BASE_TEMPLATES, ...MORE_TEMPLATES, ...CRYPTO_TEMPLATES, ...PATTERN_TEMPLATES, ...CODE_TEMPLATES, ...ALGORITHM_TEMPLATES, ...USECASE_TEMPLATES, ...BUSINESS_TEMPLATES, ...DATA_MODEL_TEMPLATES, ...INFRA_TEMPLATES];
