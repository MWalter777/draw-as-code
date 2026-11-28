import type { Template } from './templates';

// Additional templates: scaling, data patterns, security, messaging, DevOps and system design.
export const MORE_TEMPLATES: Template[] = [
  {
    id: 'autoscaling',
    name: 'Autoscaling web tier',
    category: 'Scaling & HA',
    description: 'CPU alarms trigger the autoscaler, which launches a new instance and registers it with the load balancer.',
    dsl: `title "Autoscaling web tier"
direction LR

user users "Users"
loadbalancer alb "Load Balancer"
region aws "us-east-1" {
  asg web "Auto Scaling group (min 2, max 10)" {
    server i1 "Instance 1"
    server i2 "Instance 2"
    server i3 "Instance 3 (new)"
  }
  monitoring cw "CloudWatch metrics"
  worker scaler "Autoscaler"
}
database db "Database"

users -> alb : HTTPS
alb -> i1
alb -> i2
alb -> i3
i1 -> db
i2 -> db
i3 -> db
i1 ~> cw : CPU %
i2 ~> cw : CPU %
cw -> scaler : CPU > 70%
scaler => i3 : launch

flow "Traffic spike: scale out" color=#f59e0b {
  users -> alb "1000 req/s"
  alb -> i1, i2 "heavy load"
  i1 -> cw "CPU 85%"
  & i2 -> cw "CPU 82%"
  cw -> scaler "ALARM"
  scaler -> i3 "launch instance" 1500ms
  alb -> i3 "register + traffic"
}

flow "Balanced after scaling" color=#6366f1 {
  users -> alb "GET /"
  alb -> i1 "req 1"
  & alb -> i2 "req 2"
  & alb -> i3 "req 3"
  i1 -> db
  & i2 -> db
  & i3 -> db
}
`,
  },
  {
    id: 'read-replica',
    name: 'Primary + read replica',
    category: 'Data',
    description: 'Writes go to the primary, reads to the replica; asynchronous replication via the WAL, plus automatic failover.',
    dsl: `title "Primary + read replica database"
direction LR

browser app "Application"
service api "App server"
loadbalancer proxy "DB proxy (read/write split)"
subnet data "Database cluster" {
  database primary "Primary (read/write)"
  database replica "Replica (read-only)"
  storage wal "WAL / binlog"
}
monitoring sentinel "Failover monitor"

app -> api : HTTPS
api -> proxy : SQL
proxy -> primary : writes
proxy -> replica : reads
primary -> wal : commit log
primary ~> replica : async replication
sentinel ~> primary : health check
sentinel ~> replica : promote

flow "Write path" color=#f43f5e {
  app -> api "POST /orders"
  api -> proxy "INSERT"
  proxy -> primary "write"
  primary -> wal "append WAL"
  primary -> replica "replicate (ms lag)" 1500ms
  proxy <- primary "OK"
  api <- proxy
  app <- api "201 Created"
}

flow "Read path" color=#0ea5e9 {
  app -> api "GET /orders"
  api -> proxy "SELECT"
  proxy -> replica "read"
  proxy <- replica "rows"
  api <- proxy
  app <- api "200 OK"
}

flow "Primary fails: promote replica" color=#f59e0b {
  sentinel -> primary "health check"
  sentinel <- primary "timeout"
  sentinel -> replica "PROMOTE" 1500ms
  proxy -> replica "writes now go here"
}
`,
  },
  {
    id: 'multi-region',
    name: 'Multi-region failover',
    category: 'Scaling & HA',
    description: 'Active/standby regions behind health-checked DNS with cross-region replication and backups.',
    dsl: `title "Multi-region disaster recovery"
direction LR

user users "Users"
dns dns "DNS (failover routing)"
region east "us-east-1 (active)" {
  loadbalancer lb_east "Load Balancer"
  service app_east "App"
  database db_east "Primary DB"
}
region west "us-west-2 (standby)" {
  loadbalancer lb_west "Load Balancer"
  service app_west "App (warm standby)"
  database db_west "Replica DB"
}
storage backups "Cross-region backups"

users -> dns
dns -> lb_east : primary
dns -> lb_west : failover
lb_east -> app_east
app_east -> db_east
lb_west -> app_west
app_west -> db_west
db_east ~> db_west : replication
db_east ~> backups : snapshots

flow "Normal operation" color=#22c55e {
  users -> dns "resolve app.com"
  dns -> lb_east "to us-east-1"
  lb_east -> app_east
  app_east -> db_east "write"
  db_east -> db_west "replicate"
  & db_east -> backups "snapshot"
}

flow "Region outage: failover" color=#f43f5e {
  dns -> lb_east "health check"
  dns <- lb_east "unhealthy"
  users -> dns "resolve app.com"
  dns -> lb_west "to us-west-2" 1500ms
  lb_west -> app_west
  app_west -> db_west "promoted, writes OK"
}
`,
  },
  {
    id: 'cache-aside',
    name: 'Cache-aside (Redis)',
    category: 'Data',
    description: 'Read-through on miss, fast hits, and cache invalidation on writes.',
    dsl: `title "Cache-aside pattern"
direction LR

browser client "Client"
service api "API"
cache redis "Redis"
database db "Database"

client -> api : HTTPS
api -> redis : GET / SET
api -> db : SQL

flow "Cache miss" color=#f59e0b {
  client -> api "GET /product/42"
  api -> redis "GET product:42"
  api <- redis "nil (miss)"
  api -> db "SELECT"
  api <- db "row"
  api -> redis "SET ttl=300s"
  client <- api "200 (40ms)"
}

flow "Cache hit" color=#22c55e {
  client -> api "GET /product/42"
  api -> redis "GET product:42"
  api <- redis "hit"
  client <- api "200 (2ms)"
}

flow "Write + invalidate" color=#f43f5e {
  client -> api "PUT /product/42"
  api -> db "UPDATE"
  api -> redis "DEL product:42"
  client <- api "204"
}
`,
  },
  {
    id: 'sharding',
    name: 'Database sharding',
    category: 'Scaling & HA',
    description: 'A shard router uses a shard map to send each key to the right shard, or scatter-gathers across all of them.',
    dsl: `title "Database sharding"
direction LR

browser client "Client"
service api "API"
service router "Shard router"
cache shardmap "Shard map (user_id % 3)"
group shards "Shards" {
  database s0 "Shard 0"
  database s1 "Shard 1"
  database s2 "Shard 2"
}

client -> api
api -> router
router -> shardmap : lookup
router -> s0
router -> s1
router -> s2

flow "Route by key" color=#6366f1 {
  client -> api "GET /users/7"
  api -> router "user_id=7"
  router -> shardmap "7 % 3"
  router <- shardmap "shard 1"
  router -> s1 "SELECT"
  router <- s1 "row"
  api <- router
  client <- api "200"
}

flow "Scatter-gather" color=#f59e0b {
  api -> router "top 10 users"
  router -> s0, s1, s2 "query"
  router <- s0 "partial"
  & router <- s1 "partial"
  & router <- s2 "partial"
  api <- router "merged top 10"
}
`,
  },
  {
    id: 'saga',
    name: 'Saga (orchestrated)',
    category: 'Messaging',
    description: 'A distributed transaction across services, with compensating actions when a step fails.',
    dsl: `title "Saga pattern (orchestration)"
direction LR

browser client "Client"
service orders "Order service"
database orders_db "Orders DB"
worker saga "Saga orchestrator"
topic bus "Message broker"
service inventory "Inventory service"
service payment "Payment service"
service shipping "Shipping service"

client -> orders
orders -> orders_db
orders -> saga : start
saga ~> bus : commands
bus ~> inventory
bus ~> payment
bus ~> shipping

flow "Happy path" color=#22c55e {
  client -> orders "POST /orders"
  orders -> orders_db "PENDING"
  orders -> saga "start saga"
  saga -> bus "ReserveStock"
  bus -> inventory
  saga -> bus "ChargeCard"
  bus -> payment
  saga -> bus "ShipOrder"
  bus -> shipping
  orders <- saga "COMPLETED"
}

flow "Payment fails: compensate" color=#f43f5e {
  saga -> bus "ChargeCard"
  bus -> payment
  bus <- payment "PaymentFailed"
  saga <- bus
  saga -> bus "ReleaseStock"
  bus -> inventory "compensate"
  orders <- saga "CANCELLED"
}
`,
  },
  {
    id: 'oauth',
    name: 'OAuth 2.0 / OIDC login',
    category: 'Security',
    description: 'Authorization code + PKCE, then calling an API with a verified JWT.',
    dsl: `title "OAuth 2.0 / OIDC login"
direction LR

user user "User"
browser spa "Web app (SPA)"
auth idp "Identity provider"
gateway gw "API gateway"
cache jwks "JWKS key cache"
service api "Resource API"

user -> spa
user -> idp : sign in
spa -> idp : authorize / token
spa -> gw : Bearer token
gw -> jwks : verify signature
gw -> api

flow "Auth code + PKCE" color=#8b5cf6 {
  user -> spa "click Login"
  spa -> idp "/authorize + PKCE"
  user -> idp "password + MFA"
  spa <- idp "auth code"
  spa -> idp "/token (code + verifier)"
  spa <- idp "access + ID token"
  spa -> gw "GET /me (Bearer)"
  gw -> jwks "verify JWT"
  gw -> api
  gw <- api "profile"
  spa <- gw "200"
}
`,
  },
  {
    id: 'kubernetes',
    name: 'Kubernetes ingress + HPA',
    category: 'DevOps',
    description: 'Ingress routing to services and pods, with a HorizontalPodAutoscaler adding replicas.',
    dsl: `title "Kubernetes: ingress, services, HPA"
direction LR

user users "Users"
cluster k8s "Kubernetes cluster" {
  loadbalancer ingress "Ingress controller"
  namespace shop "namespace: shop" {
    gateway web_svc "Service: web"
    container web1 "web pod 1"
    container web2 "web pod 2"
    gateway api_svc "Service: api"
    container api1 "api pod 1"
    container api2 "api pod 2"
  }
  monitoring metrics "metrics-server"
  monitoring hpa "HorizontalPodAutoscaler"
}
database pg "Managed Postgres"

users -> ingress : HTTPS
ingress -> web_svc : /
ingress -> api_svc : /api
web_svc -> web1
web_svc -> web2
api_svc -> api1
api_svc -> api2
api1 -> pg
api2 -> pg
metrics ~> hpa : CPU / memory
hpa => api_svc : scale replicas

flow "Load the website" color=#22c55e {
  users -> ingress "GET /"
  ingress -> web_svc "path /"
  web_svc -> web1 "pod 1"
  web_svc <- web1 "HTML"
  ingress <- web_svc
  users <- ingress "200"
  users -> ingress "GET /app.js"
  ingress -> web_svc
  web_svc -> web2 "pod 2 (round-robin)"
  web_svc <- web2
  users <- ingress "200"
}

flow "API request" color=#6366f1 {
  users -> ingress "GET /api/cart"
  ingress -> api_svc "path /api"
  api_svc -> api2 "round-robin"
  api2 -> pg "query"
  api2 <- pg
  api_svc <- api2
  ingress <- api_svc
  users <- ingress "200"
}

flow "Autoscale pods" color=#f59e0b {
  metrics -> hpa "CPU 90%"
  hpa -> api_svc "replicas 2 to 4" 1500ms
  ingress -> api_svc "more capacity"
  api_svc -> api1, api2 "spread load"
  api1 -> pg "query"
  & api2 -> pg "query"
}
`,
  },
  {
    id: 'video-pipeline',
    name: 'Video upload & transcoding',
    category: 'Architecture',
    description: 'Presigned uploads, event-driven transcoding workers and CDN streaming.',
    dsl: `title "Video upload & transcoding"
direction LR

mobile app "Mobile app"
gateway api "Upload API"
storage raw "Raw uploads bucket"
queue jobs "Transcode queue"
asg farm "Transcoder fleet" {
  worker t1 "Transcoder 1"
  worker t2 "Transcoder 2"
}
storage out "Processed bucket"
database meta "Video metadata"
cdn cdn "CDN"
browser viewer "Viewer"

app -> api : upload URL
app -> raw : PUT (presigned)
raw ~> jobs : object created
jobs ~> t1
jobs ~> t2
t1 -> out : renditions
t2 -> out : renditions
t1 -> meta : status
t2 -> meta : status
viewer -> cdn : HLS
cdn -> out : origin

flow "Upload, transcode, watch" color=#f43f5e {
  app -> api "get upload URL"
  app <- api "presigned URL"
  app -> raw "PUT video.mp4" 1500ms
  raw -> jobs "ObjectCreated"
  jobs -> t1 "job: 1080p"
  & jobs -> t2 "job: 720p / 480p"
  t1 -> out "1080p" 1500ms
  & t2 -> out "720p / 480p" 1500ms
  t1 -> meta "1080p READY"
  & t2 -> meta "720p READY"
  viewer -> cdn "play"
  cdn -> out "fetch segments"
  viewer <- cdn "stream"
}
`,
  },
  {
    id: 'cdc-search',
    name: 'Change data capture to search',
    category: 'Data',
    description: 'Debezium streams database changes through Kafka into an Elasticsearch index.',
    dsl: `title "Change data capture to search"
direction LR

service app "App"
database db "Postgres"
worker cdc "Debezium (CDC)"
topic kafka "Kafka"
worker indexer "Indexer"
search es "Elasticsearch"
service search_api "Search API"
browser web "Web"

app -> db : writes
db ~> cdc : WAL
cdc ~> kafka : change events
kafka ~> indexer
indexer -> es : upsert doc
web -> search_api
search_api -> es : query

flow "Keep the index in sync" color=#14b8a6 {
  app -> db "UPDATE product"
  db -> cdc "WAL entry"
  cdc -> kafka "product.updated"
  kafka -> indexer
  indexer -> es "upsert"
}

flow "Search" color=#0ea5e9 {
  web -> search_api "q=running shoes"
  search_api -> es "match query"
  search_api <- es "hits"
  web <- search_api "results"
}
`,
  },
  {
    id: 'chat',
    name: 'Real-time chat (WebSockets)',
    category: 'Messaging',
    description: 'Sticky WebSocket servers fan messages out via pub/sub, with push notifications for offline users.',
    dsl: `title "Real-time chat (WebSockets)"
direction LR

browser alice "Alice"
browser bob "Bob"
loadbalancer lb "LB (sticky sessions)"
cluster ws "WebSocket servers" {
  service ws1 "WS server 1"
  service ws2 "WS server 2"
}
topic pubsub "Redis Pub/Sub"
nosql messages "Messages store"
worker push "Push notifier"
mobile phone "Carol's phone"

alice -> lb : wss
bob -> lb : wss
lb -> ws1
lb -> ws2
ws1 -> messages : persist
ws1 ~> pubsub : publish
pubsub ~> ws2 : subscribe
ws2 -> bob : deliver
pubsub ~> push
push -> phone : APNs / FCM

flow "Send a message" color=#0ea5e9 {
  alice -> lb "Hi team!"
  lb -> ws1
  ws1 -> messages "store"
  & ws1 -> pubsub "publish room:42"
  pubsub -> ws2 "fan-out"
  & pubsub -> push "offline user"
  ws2 -> bob "deliver"
  & push -> phone "notification"
}

flow "Bob connects" color=#a855f7 {
  bob -> lb "open wss://chat"
  lb -> ws2 "sticky: always server 2"
  ws2 -> bob "connected + history"
}
`,
  },
  {
    id: 'blue-green',
    name: 'Blue/green deployment',
    category: 'DevOps',
    description: 'Deploy v2 next to v1, smoke-test it, then switch all traffic at the router.',
    dsl: `title "Blue/green deployment"
direction LR

user users "Users"
dns dns "DNS"
loadbalancer router "Router"
group blue "Blue: v1 (live)" {
  service blue1 "App v1 #1"
  service blue2 "App v1 #2"
}
group green "Green: v2 (new)" {
  service green1 "App v2 #1"
  service green2 "App v2 #2"
}
database db "Shared database"
worker ci "CI/CD pipeline"

users -> dns : resolve
users -> router : HTTPS
router -> blue1
router -> blue2
router -> green1
router -> green2
blue1 -> db
blue2 -> db
green1 -> db
green2 -> db
ci -> green1 : deploy v2
ci -> green2 : deploy v2
ci => router : switch traffic

flow "Before: all traffic on blue" color=#3b82f6 {
  users -> dns "app.com?"
  users <- dns "router IP"
  users -> router "GET /"
  router -> blue1, blue2 "live traffic"
  blue1 -> db "read/write"
  & blue2 -> db "read/write"
}

flow "Deploy green & switch" color=#10b981 {
  ci -> green1, green2 "deploy v2"
  ci -> router "smoke tests OK: switch" 1500ms
  users -> router "GET /"
  router -> green1, green2 "100% traffic"
  green1 -> db "same data"
  & green2 -> db "same data"
}
`,
  },
  {
    id: 'url-shortener',
    name: 'URL shortener (system design)',
    category: 'Architecture',
    description: 'Separate write and read paths, pre-generated keys, a hot-link cache and click analytics.',
    dsl: `title "URL shortener"
direction LR

browser user "Browser"
loadbalancer lb "Load balancer"
service shorten "Shorten service"
service redirect "Redirect service"
worker keygen "Key generator"
nosql kv "URL store (KV)"
cache hot "Hot links cache"
topic clicks "Click stream"
worker analytics "Analytics"

user -> lb
lb -> shorten : POST /shorten
lb -> redirect : GET /:code
shorten -> keygen : next key
shorten -> kv : put
redirect -> hot
redirect -> kv
redirect ~> clicks : click event
clicks ~> analytics

flow "Shorten a URL" color=#8b5cf6 {
  user -> lb "POST long URL"
  lb -> shorten
  shorten -> keygen "next key"
  shorten <- keygen "aZ3kq"
  shorten -> kv "aZ3kq: long URL"
  lb <- shorten
  user <- lb "sho.rt/aZ3kq"
}

flow "Redirect" color=#22c55e {
  user -> lb "GET /aZ3kq"
  lb -> redirect
  redirect -> hot "lookup"
  redirect <- hot "miss"
  redirect -> kv "get"
  redirect <- kv "long URL"
  redirect -> clicks "click"
  & lb <- redirect "301"
  user <- lb "redirect"
  clicks -> analytics
}
`,
  },
];
