import type { Template } from './templates';

// Cryptography walkthroughs and classic design patterns, each told as an animated flow.

export const CRYPTO_TEMPLATES: Template[] = [
  {
    id: 'tls-handshake',
    name: 'TLS 1.3 handshake',
    category: 'Cryptography',
    description: 'How a browser and server agree on keys, and how the certificate proves who the server is.',
    dsl: `title "TLS 1.3 handshake"
direction LR

browser client "Browser" comment="Wants a private, verified connection to the site"
group site "example.com" {
  server web "Web server" comment="Proves its identity and agrees on keys with the browser"
  certificate cert "Server certificate" comment="Says this public key belongs to this domain, signed by a CA"
  secret pkey "Server private key" comment="Never leaves the server; proves it owns the certificate"
}
certificate ca "Trusted root CA" comment="Authority the browser already trusts"

client -> web : TCP :443
web -> cert : presents
web -> pkey : signs with
client -> ca : verify chain

flow "Handshake" color=#d946ef {
  client -> web "ClientHello + key share" note="The browser says hello and sends half of a fresh key exchange"
  web -> cert "load cert chain"
  & web -> pkey "sign handshake transcript"
  web <- pkey "CertificateVerify"
  client <- web "ServerHello + cert + Finished" 1200ms note="The server answers with its half, its certificate and a signature"
  client -> ca "issued by a CA I trust?" note="The browser checks the certificate was signed by a trusted authority"
  client <- ca "yes: root is in trust store"
  client -> web "Finished"
  client -> web "encrypted HTTP (AES-GCM)" 1200ms note="Both sides now share a secret key; everything after this is encrypted"
  client <- web "encrypted response"
}
`,
  },
  {
    id: 'envelope-encryption',
    name: 'Envelope encryption (KMS)',
    category: 'Cryptography',
    description: 'Encrypt data with a one-off data key, and protect that key with a master key that never leaves KMS.',
    dsl: `title "Envelope encryption with KMS"
direction LR

user user "User" comment="Uploads a private file"
service app "App service" comment="Encrypts data locally; never stores a usable key"
kms kms "KMS (master key)" comment="Holds the master key; it never leaves KMS"
secret dek "Data key (DEK)" comment="One-off key that encrypts this file, stored only in wrapped form"
storage bucket "Encrypted storage" comment="Holds the ciphertext plus the wrapped data key"

user -> app : upload file
app -> kms : GenerateDataKey / Decrypt
app -> dek : encrypt / decrypt with
app -> bucket : ciphertext + wrapped DEK

flow "Encrypt & store" color=#d946ef {
  user -> app "upload report.pdf"
  app -> kms "GenerateDataKey" note="The app asks KMS for a new one-off data key"
  app <- kms "plain DEK + wrapped DEK" note="KMS returns the key twice: usable, and locked with the master key"
  app -> dek "AES-256 encrypt the file"
  app -> bucket "ciphertext + wrapped DEK" 1200ms note="Only the locked key is stored, so the file is useless without KMS"
  user <- app "saved"
}

flow "Read & decrypt" color=#0ea5e9 {
  user -> app "download report.pdf"
  app -> bucket "GET object"
  app <- bucket "ciphertext + wrapped DEK"
  app -> kms "Decrypt(wrapped DEK)"
  app <- kms "plain DEK"
  app -> dek "decrypt file, wipe key"
  user <- app "report.pdf"
}
`,
  },
  {
    id: 'e2e-messaging',
    name: 'End-to-end encrypted chat',
    category: 'Cryptography',
    description: 'Public keys are shared through a directory; the relay server only ever sees ciphertext.',
    dsl: `title "End-to-end encrypted messaging"
direction LR

mobile alice "Alice's phone" comment="Encrypts on the phone before sending"
secret alice_keys "Alice's key pair" comment="Her private key never leaves her phone"
service directory "Public key directory" comment="Lets anyone look up a public key"
service relay "Relay server" comment="Forwards messages it cannot read"
mobile bob "Bob's phone" comment="Decrypts on his phone"
secret bob_keys "Bob's key pair" comment="Only Bob can decrypt messages sent to him"

bob -> directory : publish public key
alice -> directory : fetch Bob's key
alice -> alice_keys : ECDH
alice -> relay : ciphertext
relay -> bob : ciphertext
bob -> bob_keys : ECDH

flow "Bob registers" color=#22c55e {
  bob -> bob_keys "generate key pair"
  bob <- bob_keys "public key"
  bob -> directory "upload PUBLIC key only"
}

flow "Alice sends 'Hi'" color=#d946ef {
  alice -> directory "get Bob's public key"
  alice <- directory "Bob's public key"
  alice -> alice_keys "my private + Bob's public"
  alice <- alice_keys "shared secret"
  alice -> relay "encrypted 'Hi'" 1200ms
  relay -> bob "still unreadable here"
  bob -> bob_keys "my private + Alice's public"
  bob <- bob_keys "same secret: 'Hi'"
}
`,
  },
  {
    id: 'code-signing',
    name: 'Digital signatures (code signing)',
    category: 'Cryptography',
    description: 'CI signs a hash of the artifact with a private key; the deploy target verifies it with the public key.',
    dsl: `title "Digital signatures: code signing"
direction LR

user dev "Developer" comment="Merges code; signing happens automatically"
worker ci "Build pipeline" comment="Builds the artifact and asks for a signature"
kms signer "Signing key (HSM)" comment="Private signing key inside hardware; it cannot be copied"
storage registry "Artifact registry" comment="Stores the artifact with its signature"
server deploy "Production server" comment="Refuses to run anything whose signature does not check out"
certificate pub "Public key / cert" comment="Public key used to verify signatures; safe to share"

dev -> ci : git push
ci -> signer : sign digest
ci -> registry : artifact + signature
deploy -> registry : pull
deploy -> pub : verify

flow "Build & sign" color=#d946ef {
  dev -> ci "push v1.4"
  ci -> signer "SHA-256 of app.tar"
  ci <- signer "signature (private key)"
  ci -> registry "app.tar + app.sig"
}

flow "Verify before running" color=#10b981 {
  deploy -> registry "pull v1.4"
  deploy <- registry "app.tar + app.sig"
  deploy -> pub "check sig against hash"
  deploy <- pub "valid: safe to run"
}
`,
  },
  {
    id: 'password-hashing',
    name: 'Password storage (salt + hash)',
    category: 'Cryptography',
    description: 'Never store passwords: store a salted, slow hash (bcrypt/argon2) and compare on login.',
    dsl: `title "Storing passwords safely"
direction LR

browser user "Sign-up form" comment="Where the password is typed, sent only over HTTPS"
service auth "Auth service" comment="Hashes passwords; never logs or stores them"
secret hasher "argon2id (salt + slow hash)" comment="Deliberately slow, salted hash: guessing becomes very costly"
database users "users table" comment="Stores salt + hash only, never the password"

user -> auth : HTTPS
auth -> hasher : hash(password, salt)
auth -> users : store salt + hash

flow "Sign up" color=#d946ef {
  user -> auth "email + password"
  auth -> hasher "random salt + password"
  auth <- hasher "hash (≈100 ms on purpose)"
  auth -> users "INSERT salt, hash"
  user <- auth "account created"
}

flow "Log in" color=#0ea5e9 {
  user -> auth "email + password"
  auth -> users "SELECT salt, hash"
  auth <- users "salt, stored hash"
  auth -> hasher "hash(input, salt)"
  auth <- hasher "matches stored hash?"
  user <- auth "session cookie"
}
`,
  },
];

export const PATTERN_TEMPLATES: Template[] = [
  {
    id: 'observer',
    name: 'Observer',
    category: 'Design patterns',
    description: 'A subject keeps a list of observers and notifies all of them when its state changes.',
    dsl: `title "Observer pattern"
direction LR

caller app "Client code" comment="Registers observers and triggers changes"
class store "OrderStore (subject)" comment="The subject: keeps the observer list and notifies it"
interface observer "Observer interface" comment="The update(event) contract every listener implements"
class email "EmailNotifier" comment="Sends a receipt when an order is placed"
class stats "StatsDashboard" comment="Updates live sales numbers"
class audit "AuditLog" comment="Writes a permanent record of the change"

app -> store : subscribe / placeOrder
store -> observer : notify(event)
observer -> email, stats, audit : update()

flow "Subscribe" color=#14b8a6 {
  app -> store "subscribe(email, stats, audit)"
}

flow "Notify everyone" color=#f59e0b {
  app -> store "placeOrder()" note="Something changes in the subject"
  store -> observer "notify(OrderPlaced)" note="The subject does not know who listens; it just notifies the interface"
  observer -> email, stats, audit "update(event)" note="Every subscribed observer reacts in its own way"
}
`,
  },
  {
    id: 'strategy',
    name: 'Strategy',
    category: 'Design patterns',
    description: 'Swap an algorithm at runtime: the context delegates to whichever strategy is plugged in.',
    dsl: `title "Strategy pattern"
direction LR

caller checkout "Checkout" comment="Picks a strategy based on the customer's choice"
class ctx "PaymentContext" comment="Uses whatever strategy it was given; no if/else per method"
interface strategy "PaymentStrategy" comment="Common pay(amount) contract"
class card "CardStrategy" comment="Pays by card"
class paypal "PayPalStrategy" comment="Pays through PayPal"
class crypto "CryptoStrategy" comment="Pays with cryptocurrency; added without touching the context"

checkout -> ctx : pay(amount)
ctx -> strategy : execute(amount)
strategy -> card, paypal, crypto : implemented by

flow "Pay by card" color=#14b8a6 {
  checkout -> ctx "setStrategy(card); pay(40)"
  ctx -> strategy "execute(40)"
  strategy -> card "charge card"
  checkout <- ctx "paid"
}

flow "Swap at runtime" color=#8b5cf6 {
  checkout -> ctx "setStrategy(paypal)"
  ctx -> strategy "execute(40)"
  strategy -> paypal "redirect to PayPal"
  checkout -> ctx "setStrategy(crypto)"
  ctx -> strategy "execute(40)"
  strategy -> crypto "send to wallet"
}
`,
  },
  {
    id: 'decorator',
    name: 'Decorator',
    category: 'Design patterns',
    description: 'Wrap an object in layers that add behaviour (compression, encryption) without changing it.',
    dsl: `title "Decorator pattern"
direction LR

caller app "Client code" comment="Sees only a DataSource; does not know about the layers"
interface source "DataSource interface" comment="The read/write contract every layer keeps"
class compress "CompressionDecorator" comment="Adds compression, then passes the call inward"
class encrypt "EncryptionDecorator" comment="Adds encryption, then passes the call inward"
class file "FileDataSource" comment="The real object that writes to disk"

app -> source : write(data)
source -> compress : outer layer
compress -> encrypt : wraps
encrypt -> file : wraps

flow "write(data) through the layers" color=#14b8a6 {
  app -> source "write('hello')"
  source -> compress "gzip"
  compress -> encrypt "AES encrypt"
  encrypt -> file "write bytes to disk"
  encrypt <- file "ok"
  compress <- encrypt
  source <- compress
  app <- source "done"
}
`,
  },
  {
    id: 'adapter',
    name: 'Adapter',
    category: 'Design patterns',
    description: 'Make an incompatible third-party API fit the interface your code already expects.',
    dsl: `title "Adapter pattern"
direction LR

caller app "App code" comment="Written against our own interface, not Stripe"
interface target "PaymentGateway interface" comment="The interface the app expects"
class adapter "StripeAdapter" comment="Translates our calls into Stripe SDK calls"
external stripe "Stripe SDK" comment="Third-party SDK with a different API"

app -> target : charge(order)
target -> adapter : implemented by
adapter -> stripe : translates calls

flow "charge(order)" color=#14b8a6 {
  app -> target "charge(order)"
  target -> adapter "charge(order)"
  adapter -> stripe "paymentIntents.create({ amount: cents })"
  adapter <- stripe "PaymentIntent"
  target <- adapter "Receipt"
  app <- target "Receipt"
}
`,
  },
  {
    id: 'chain-of-responsibility',
    name: 'Chain of responsibility',
    category: 'Design patterns',
    description: 'A request passes through a chain of handlers (middleware); any handler can stop it.',
    dsl: `title "Chain of responsibility (middleware)"
direction LR

browser req "HTTP request" comment="Incoming request that passes through every handler"
module auth "AuthHandler" comment="Stops the request if the user is not logged in"
module rate "RateLimitHandler" comment="Stops clients that send too many requests"
module validate "ValidationHandler" comment="Stops requests with invalid data"
class controller "OrderController" comment="Only runs if every handler let the request through"

req -> auth -> rate -> validate -> controller

flow "Passes every handler" color=#14b8a6 {
  req -> auth "Bearer token"
  auth -> rate "token ok"
  rate -> validate "under limit"
  validate -> controller "body ok: handle()"
  validate <- controller "201"
  rate <- validate
  auth <- rate
  req <- auth "201 Created"
}

flow "Stopped early" color=#ef4444 {
  req -> auth "no token"
  req <- auth "401: chain stops here"
}
`,
  },
  {
    id: 'circuit-breaker',
    name: 'Circuit breaker',
    category: 'Design patterns',
    description: 'Stop calling a failing dependency for a while and fail fast with a fallback instead.',
    dsl: `title "Circuit breaker"
direction LR

service orders "Order service" comment="Needs payments, but must not hang when payments are down"
class breaker "CircuitBreaker" comment="Closed: calls pass; Open: fails fast; Half-open: tries again"
external payments "Payment API" comment="Remote dependency that sometimes fails or is slow"
monitoring counter "Failure counter" comment="Counts recent failures to decide when to open"
cache fallback "Fallback response" comment="Answer used while the circuit is open"

orders -> breaker : call()
breaker -> payments : CLOSED: forward
breaker -> counter : record result
breaker -> fallback : OPEN: fail fast

flow "Closed (healthy)" color=#22c55e {
  orders -> breaker "pay()"
  breaker -> payments "forward"
  breaker <- payments "200"
  breaker -> counter "success"
  orders <- breaker "ok"
}

flow "Failures trip it" color=#f59e0b {
  orders -> breaker "pay()"
  breaker -> payments "forward"
  breaker <- payments "timeout"
  breaker -> counter "5th failure: OPEN"
}

flow "Open (fail fast)" color=#ef4444 {
  orders -> breaker "pay()"
  breaker -> fallback "skip the remote call"
  breaker <- fallback "'try again later'"
  orders <- breaker "instant answer"
}
`,
  },
  {
    id: 'outbox',
    name: 'Transactional outbox',
    category: 'Design patterns',
    description: 'Write the change and the event in one DB transaction; a relay publishes events reliably.',
    dsl: `title "Transactional outbox"
direction LR

service orders "Order service" comment="Saves the order and the event in one transaction"
group tx "One database transaction" {
  database orders_tbl "orders table" comment="The business data"
  database outbox "outbox table" comment="Events waiting to be published, committed with the order"
}
worker relay "Outbox relay" comment="Publishes outbox rows and marks them as sent"
topic bus "Message broker" comment="Delivers events to other services"
service shipping "Shipping service" comment="Reacts to OrderPlaced; must handle duplicates"

orders -> orders_tbl : INSERT order
orders -> outbox : INSERT event
relay -> outbox : poll
relay ~> bus : publish
bus ~> shipping : consume

flow "Order placed" color=#14b8a6 {
  orders -> orders_tbl "INSERT order"
  & orders -> outbox "INSERT OrderPlaced"
  relay -> outbox "poll new rows"
  relay <- outbox "OrderPlaced"
  relay -> bus "publish"
  bus -> shipping "OrderPlaced"
}
`,
  },
];
