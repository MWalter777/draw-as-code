import type { Template } from './templates';

/**
 * Infrastructure: network diagrams, cloud infrastructure, Docker, Kubernetes and delivery
 * pipelines. Flows follow one packet, one request or one release through the parts.
 */
export const INFRA_TEMPLATES: Template[] = [
  {
    id: 'network-office',
    name: 'Small office network',
    category: 'Networks & cloud',
    description: 'Internet, router, firewall, a switch, Wi-Fi, office PCs, a file server and a VPN for remote staff.',
    dsl: `title "Small office network"
direction LR

internet net "Internet" comment="The public internet"
workstation remote "Remote laptop" comment="Someone working from home"
router router "Edge router" comment="Joins the office to the internet provider"
firewall fw "Firewall" comment="Only lets allowed traffic in and out"
vpn vpn "VPN gateway" comment="Encrypted tunnel for remote staff"
subnet lan "Office LAN 10.0.0.0/24" {
  switch sw "Core switch" comment="Every wired device plugs into it"
  wifi ap "Office Wi-Fi" comment="Wireless access for laptops and phones"
  workstation pc1 "Reception PC" comment="A wired desktop computer"
  workstation laptop "Staff laptop" comment="Joins the network over Wi-Fi"
  server files "File server" comment="Shared folders, only reachable inside the office"
}

net -> router
router -> fw
remote -> vpn : tunnel
net -> vpn
vpn -> fw
fw -> sw
sw -> ap
sw -> pc1
ap -> laptop
sw -> files

flow "Browsing the web" color=#8b5cf6 {
  laptop -> ap "Wi-Fi" note="The laptop joins over Wi-Fi"
  ap -> sw
  sw -> fw "to 93.184.216.34"
  fw -> router "allowed: HTTPS"
  router -> net "NAT to the public IP"
  pc1 -> sw "same path from a wired PC"
}

flow "Remote worker opens a file" color=#10b981 {
  remote -> vpn "encrypted" note="A VPN makes the home laptop part of the office network"
  net -> vpn "over the internet"
  vpn -> fw
  fw -> sw
  sw -> files "open contracts.xlsx"
}`,
  },
  {
    id: 'network-datacenter',
    name: 'Data center network',
    category: 'Networks & cloud',
    description: 'A three-layer data center network: redundant core, distribution and top-of-rack access switches in front of the servers.',
    dsl: `title "Data center network"
direction TB

internet isp "Internet (2 providers)" comment="Two providers, so one can fail"
router edge "Edge routers" comment="Routes traffic between the providers and the data center"
firewall fw "Firewall pair" comment="Two firewalls in active/standby"
switch core1 "Core switch A" comment="Fast switch joining all racks"
switch core2 "Core switch B" comment="Two of everything: one can fail without an outage"
zone rack_a "Rack A" {
  switch tor_a "Top-of-rack switch A" comment="Connects the servers in rack A"
  server web1 "Web server 1" comment="Serves web requests"
  server db1 "DB server 1" comment="Database server in rack A"
}
zone rack_b "Rack B" {
  switch tor_b "Top-of-rack switch B" comment="Connects the servers in rack B; linked to both cores"
  server web2 "Web server 2" comment="Second web server in another rack"
  server db2 "DB server 2" comment="Database replica in rack B"
}

isp -> edge
edge -> fw
fw -> core1
fw -> core2
core1 -> tor_a
core2 -> tor_b
core1 -> tor_b
tor_a -> web1
tor_a -> db1
tor_b -> web2
tor_b -> db2

flow "A request reaches a web server" color=#8b5cf6 {
  isp -> edge "HTTPS"
  edge -> fw
  fw -> core1 note="Core switches carry traffic between racks at high speed"
  core1 -> tor_a "rack A"
  tor_a -> web1
  tor_a -> db1 "query"
}

flow "Core A fails" color=#f43f5e {
  fw -> core2 "failover" note="With core A down, traffic takes the redundant path"
  core2 -> tor_b
  tor_b -> web2
  tor_b -> db2
  core1 -> tor_b "back when A recovers"
}`,
  },
  {
    id: 'cloud-aws-vpc',
    name: 'AWS VPC with public and private subnets',
    category: 'Networks & cloud',
    description: 'Cloud infrastructure: internet gateway, load balancer in public subnets, app servers in private subnets, NAT and a managed database.',
    dsl: `title "AWS VPC with public and private subnets"
direction LR

user visitor "Visitor" comment="Someone using the website"
region aws "eu-west-1" {
  vpc vpc "VPC 10.0.0.0/16" {
    router igw "Internet gateway" comment="The VPC’s door to the internet"
    subnet public "Public subnet" {
      loadbalancer alb "Load balancer" comment="Spreads requests across the app servers"
      router nat "NAT gateway" comment="Lets private servers reach the internet, never the other way round"
    }
    subnet private "Private subnet" {
      server app1 "App server 1" comment="No public IP: only reachable through the load balancer"
      server app2 "App server 2" comment="A second server in another availability zone"
    }
    subnet data "Database subnet" {
      database rds "RDS Postgres" comment="Managed database, not reachable from the internet"
    }
  }
  storage s3 "S3 bucket" comment="Reached through a VPC endpoint, without the internet"
}
internet net "Internet" comment="Public internet: package mirrors, external APIs"

visitor -> igw : HTTPS
igw -> alb
alb -> app1
alb -> app2
app1 -> rds
app2 -> rds
app1 -> nat : updates
nat -> net
app2 -> s3 : uploads

flow "A visitor's request" color=#8b5cf6 {
  visitor -> igw "HTTPS" note="Only the public subnet is reachable from the internet"
  igw -> alb
  alb -> app1 "round robin"
  app1 -> rds "SELECT" note="The database sits in its own subnet, with no internet route"
  alb -> app2 "next request"
  app2 -> rds
  app2 -> s3 "save image"
}

flow "Servers download updates" color=#f59e0b {
  app1 -> nat "apt update" note="Outbound only: NAT hides the private servers"
  nat -> net
}`,
  },
  {
    id: 'cloud-hybrid',
    name: 'Hybrid cloud with site-to-site VPN',
    category: 'Networks & cloud',
    description: 'An office and an Azure network joined by a site-to-site VPN: staff use the cloud app, which reads the on-premises ERP.',
    dsl: `title "Hybrid cloud with site-to-site VPN"
direction LR

group office "Head office (on-premises)" {
  workstation staff "Staff PC" comment="An employee in the office"
  server erp "ERP server" comment="Stays on-premises: stock and accounting"
  vpn vpn_office "Office VPN device" comment="The office end of the tunnel"
}
internet net "Internet" comment="Carries the encrypted tunnel"
region azure "Azure West Europe" {
  vpc vnet "Virtual network" {
    vpn vpn_cloud "VPN gateway" comment="The Azure end of the tunnel"
    service app "Web app" comment="The company’s web app, hosted in Azure"
    database sql "Azure SQL" comment="The web app’s database"
  }
}

staff -> vpn_office
vpn_office -> net : IPsec tunnel
net -> vpn_cloud
vpn_cloud -> app
app -> sql
app -> erp : stock levels

flow "Staff use the cloud app" color=#8b5cf6 {
  staff -> vpn_office "open the app"
  vpn_office -> net "encrypted" note="A site-to-site VPN joins the two networks as if they were one"
  net -> vpn_cloud
  vpn_cloud -> app
  app -> sql "orders"
  app -> erp "stock levels" note="The cloud app still reads the ERP that stays in the office"
}`,
  },
  {
    id: 'docker-compose',
    name: 'Docker Compose web stack',
    category: 'DevOps',
    description: 'One Docker host running nginx, an API, a worker, Postgres and Redis, with a volume that keeps the database files.',
    dsl: `title "Docker Compose web stack"
direction LR

browser user "Browser" comment="Reaches only the published port 443"
host compose "docker compose: shop" {
  container web "nginx" comment="Serves the site and proxies /api"
  container api "api (Node)" comment="The application logic"
  container worker "worker" comment="Sends emails and resizes images in the background"
  database db "postgres" comment="Its data files live on the volume"
  cache redis "redis" comment="Job queue between the API and the worker"
  volume pgdata "pgdata volume" comment="Database files survive container restarts"
}

user -> web : :443
web -> api : /api
api -> db
api -> redis : enqueue
worker -> redis : jobs
db -> pgdata : mount

flow "A request" color=#2496ed {
  user -> web "GET /api/orders" note="Only nginx publishes a port to the host"
  web -> api "proxy" note="Containers reach each other by service name on the Compose network"
  api -> db "SELECT"
  db -> pgdata "read"
  api -> redis "enqueue email"
  worker -> redis "take job"
}`,
  },
  {
    id: 'docker-build-run',
    name: 'Docker build, push and run',
    category: 'DevOps',
    description: 'From a Dockerfile to running containers: build an image, push it to a registry and pull it on the servers.',
    dsl: `title "Docker build, push and run"
direction LR

workstation dev "Developer laptop" comment="Where the code and Dockerfile are edited"
file dockerfile "Dockerfile" comment="The recipe: base image, files, command"
image img "shop-api:1.4" comment="Built image, tagged with a version"
registry reg "Registry (GHCR)" comment="Stores and serves the images"
host prod "Production host" {
  container c1 "shop-api #1" comment="A running copy of the image"
  container c2 "shop-api #2" comment="An identical second copy"
  volume logs "logs volume" comment="Logs kept outside the containers"
}

dev -> dockerfile : edit
dockerfile -> img : docker build
img -> reg : docker push
reg -> c1 : docker pull
reg -> c2 : docker pull
c1 -> logs
c2 -> logs

flow "Ship a new version" color=#2496ed {
  dev -> dockerfile "add a dependency"
  dockerfile -> img "docker build" note="Each instruction becomes a cached layer of the image"
  img -> reg "docker push" note="The registry stores versioned images"
  reg -> c1 "pull 1.4" note="Servers pull the same image, so every copy is identical"
  & reg -> c2 "pull 1.4"
  c1 -> logs "write logs"
  & c2 -> logs
}`,
  },
  {
    id: 'k8s-cluster',
    name: 'Kubernetes cluster architecture',
    category: 'DevOps',
    description: 'Inside a cluster: the control plane (API server, etcd, scheduler, controllers) and worker nodes with kubelets and pods.',
    dsl: `title "Kubernetes cluster architecture"
direction LR

workstation kubectl "kubectl" comment="The command-line tool that talks to the API server"
cluster k8s "Kubernetes cluster" {
  group cp "Control plane" {
    service apiserver "kube-apiserver" comment="The only entry point: every change goes through it"
    database etcd "etcd" comment="Stores the desired and current state"
    service scheduler "kube-scheduler" comment="Picks a node for each new pod"
    service controllers "controller-manager" comment="Keeps the actual state equal to the desired state"
  }
  group node1 "Worker node 1" {
    service kubelet1 "kubelet" comment="The agent on each node that runs pods"
    container pod1 "Pod: web" comment="One or more containers scheduled together"
    service proxy1 "kube-proxy" comment="Network rules that send Service traffic to pods"
  }
  group node2 "Worker node 2" {
    service kubelet2 "kubelet" comment="The agent on node 2"
    container pod2 "Pod: web" comment="A second replica of the web pod"
  }
}

kubectl -> apiserver : apply
apiserver -> etcd
controllers -> apiserver : watch
scheduler -> apiserver : bind
apiserver -> kubelet1
apiserver -> kubelet2
kubelet1 -> pod1 : start
kubelet2 -> pod2 : start
proxy1 -> pod1 : route

flow "kubectl apply a Deployment" color=#326ce5 {
  kubectl -> apiserver "deployment.yaml"
  apiserver -> etcd "save desired state" note="Nothing runs yet: the wish is just written down"
  controllers -> apiserver "create 2 pods" note="A controller sees 0 of 2 replicas and creates pods"
  scheduler -> apiserver "pod → node 1, pod → node 2"
  apiserver -> kubelet1 "run pod"
  & apiserver -> kubelet2 "run pod"
  kubelet1 -> pod1 "start containers"
  & kubelet2 -> pod2 "start containers"
  proxy1 -> pod1 "Service traffic" note="kube-proxy routes Service traffic to the pods"
}`,
  },
  {
    id: 'cicd-monorepo',
    name: 'Monorepo CI/CD pipeline',
    category: 'DevOps',
    description: 'A pull request tests only the apps it changed, builds and scans images, deploys to staging and waits for approval.',
    dsl: `title "Monorepo CI/CD pipeline"
direction LR

workstation dev "Developer" comment="Opens a pull request"
external gh "GitHub pull request" comment="Every push triggers the pipeline"
worker detect "Detect changed apps" comment="Looks at the changed paths"
worker test_web "Test web" comment="Unit and end-to-end tests of the web app"
worker test_api "Test api" comment="Tests of the API"
image build "Build images" comment="One image per changed app"
worker scan "Security scan" comment="Checks the images for known vulnerabilities"
registry reg "Registry" comment="Stores the tested images"
server staging "Staging" comment="A copy of production for final checks"
xor approve "Approve release?" comment="Manual approval gate"
server prod "Production" comment="Live for every user"

dev -> gh : push
gh -> detect
detect -> test_web
detect -> test_api
test_web -> build
test_api -> build
build -> scan
scan -> reg
reg -> staging
staging -> approve
approve -> prod : yes

flow "Release" color=#f59e0b {
  dev -> gh "PR #318"
  gh -> detect "CI starts" note="Only apps touched by the change are tested"
  detect -> test_web "web changed"
  & detect -> test_api "api changed"
  test_web -> build
  & test_api -> build
  build -> scan "images" note="Scan for known vulnerabilities before anything is deployed"
  scan -> reg "push"
  reg -> staging "deploy"
  staging -> approve "smoke tests green"
  approve -> prod "yes" note="A person approves the release to production"
}`,
  },
  {
    id: 'canary-release',
    name: 'Canary release pipeline',
    category: 'DevOps',
    description: 'A deployment pipeline that sends 5% of traffic to the new version, watches the metrics, then promotes or rolls back.',
    dsl: `title "Canary release pipeline"
direction LR

user users "Users" comment="Real traffic"
registry reg "Registry" comment="Holds the new v2 image"
worker deploy "Deploy v2 to 5%" comment="Starts a few v2 instances"
loadbalancer lb "Load balancer" comment="Splits traffic by weight"
server v1 "v1 (95%)" comment="The current stable version"
server v2 "v2 canary (5%)" comment="The new version, on a small share of traffic"
monitoring mon "Error rate and latency" comment="Dashboards and alerts comparing v1 and v2"
xor healthy "Healthy?" comment="Is v2 as good as v1?"
worker promote "Promote to 100%" comment="All traffic moves to v2"
worker rollback "Roll back" comment="All traffic back to v1"

reg -> deploy
deploy -> v2
users -> lb
lb -> v1 : 95%
lb -> v2 : 5%
v1 -> mon
v2 -> mon
mon -> healthy
healthy -> promote : yes
healthy -> rollback : no
promote -> lb : shift traffic
rollback -> lb : back to v1

flow "Healthy: promote" color=#10b981 {
  reg -> deploy "v2 image"
  deploy -> v2
  users -> lb
  lb -> v1 "95%"
  & lb -> v2 "5%" note="Only a few users try the new version"
  v1 -> mon
  & v2 -> mon "metrics" note="Compare the canary with the current version"
  mon -> healthy
  healthy -> promote "yes"
  promote -> lb "100% to v2"
}

flow "Errors: roll back" color=#f43f5e {
  v2 -> mon "5xx up 3%"
  mon -> healthy
  healthy -> rollback "no" note="Problems hit 5% of users for minutes, not everyone"
  rollback -> lb "100% to v1"
}`,
  },
  {
    id: 'gitflow',
    name: 'Gitflow branching strategy',
    category: 'DevOps',
    description: 'Feature, bugfix and hotfix branches around develop, a release branch tested on qa and stable, and tagged versions on main.',
    dsl: `title "Gitflow branching strategy"
direction LR

lane main "main" {
  vertex m_init "v0.1" color=#0ea5e9 comment="main holds only released code. Every commit here is a tagged version"
  vertex m_hot "v0.1.1" color=#0ea5e9 comment="Patch version with the hotfix, deployed to production"
  vertex m_rel "v1.0" color=#0ea5e9 comment="The tested release is merged and tagged v1.0"
}
lane hotfix "hotfix/*" {
  vertex hot "hotfix/0.1.1" color=#ef4444 comment="An urgent production bug is fixed on a branch from main, without waiting for develop"
}
lane stable "stable" {
  vertex st "Release candidate" color=#64748b comment="Pre-production: the build that passed QA gets a final check with production-like data"
}
lane qa "qa" {
  vertex qa1 "QA: rc1" color=#8b5cf6 comment="The release is deployed to the QA environment for testers and automated tests"
  vertex qa2 "QA: rc2" color=#8b5cf6 comment="The fixed release is tested again and signed off"
}
lane release "release/*" {
  vertex r_cut "release/1.0" color=#22c55e comment="Cut from develop: the scope of 1.0 is frozen, only fixes from now on"
  vertex r_fix "Fix merged" color=#22c55e comment="The release branch collects the fixes found in testing"
}
lane bugfix "bugfix/*" {
  vertex bf "bugfix/cart-total" color=#f97316 comment="A bug found in QA is fixed on its own branch, created from the release branch"
}
lane develop "develop" {
  vertex d0 "develop" color=#eab308 comment="The integration branch, created from main. Finished work lands here first"
  vertex d1 "commit" color=#eab308 comment="Day-to-day commits"
  vertex d_hot "Merge hotfix" color=#eab308 comment="The hotfix also goes to develop, so the next release keeps it"
  vertex d_feat "Merge login" color=#eab308 comment="A finished feature is merged after review and a green CI build"
  vertex d_rel "Merge fixes" color=#eab308 comment="Fixes made on the release branch flow back to develop"
  vertex d_cart "Merge cart" color=#eab308 comment="A longer feature lands after 1.0, so it ships in the next release"
}
lane features "feature/*" {
  vertex fl "feature/login" color=#ec4899 comment="One short-lived branch per feature, created from develop"
  vertex fc "feature/cart" color=#ec4899 comment="Features run in parallel: this one takes longer and misses the 1.0 release"
}

m_init -> m_hot
m_hot -> m_rel
m_init -> d0 : create develop
d0 -> d1
d1 -> fl : branch
m_init -> hot : branch
hot -> m_hot : merge + tag
hot -> d_hot : merge
d1 -> d_hot
d_hot -> fc : branch
fl -> d_feat : merge
d_hot -> d_feat
d_feat -> r_cut : branch
r_cut -> qa1 : deploy
qa1 -> bf : bug found
bf -> r_fix : merge fix
r_fix -> qa2 : deploy
r_fix -> d_rel : merge back
d_feat -> d_rel
qa2 -> st : promote
st -> m_rel : merge + tag
d_rel -> d_cart
fc -> d_cart : merge

flow "Feature into develop" color=#ec4899 {
  m_init -> d0 "create develop" note="develop starts from main and stays open for the whole project"
  d0 -> d1 "commit"
  d1 -> fl "branch" note="Each feature gets its own branch from develop"
  fl -> d_feat "pull request" note="Merged only after code review and a green CI build"
  d_hot -> fc "branch" note="Another feature starts later and runs in parallel"
}

flow "Hotfix in production" color=#ef4444 {
  m_init -> hot "branch from v0.1" note="Urgent: the fix starts from what runs in production, not from develop"
  hot -> m_hot "merge + tag v0.1.1" note="A patch version goes out without the unfinished work in develop"
  & hot -> d_hot "merge" note="The hotfix is merged into develop too, so it is not lost"
}

flow "Release 1.0" color=#22c55e {
  d_feat -> r_cut "branch release/1.0" note="The release branch freezes the scope. develop keeps moving"
  r_cut -> qa1 "deploy" note="Testers work on the release build in the QA environment"
  qa1 -> bf "bug found" note="The fix is made on a bugfix branch from release, not from develop"
  bf -> r_fix "merge fix"
  r_fix -> qa2 "deploy rc2" note="QA tests the fixed release again"
  & r_fix -> d_rel "merge back" note="The fix also goes back to develop, so the next release keeps it"
  qa2 -> st "promote" note="The same build is checked once more in pre-production"
  st -> m_rel "merge + tag v1.0" note="main only receives tested code. The tag triggers the production deploy"
  fc -> d_cart "merge" note="feature/cart was not ready, so it waits for the next release"
}

flow "main and develop over time" color=#eab308 {
  m_init -> m_hot "v0.1 → v0.1.1" note="main only moves when a hotfix or a release is merged"
  & d1 -> d_hot "commits" note="develop moves all the time"
  m_hot -> m_rel "v0.1.1 → v1.0"
  & d_hot -> d_feat
  d_feat -> d_rel
  d_rel -> d_cart note="develop is already collecting work for the next release"
}`,
  },
];
