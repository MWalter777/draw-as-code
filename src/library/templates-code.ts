import type { Template } from './templates';

/** Code-level templates: classes, objects, methods, states. They use node comments to explain each part. */
export const CODE_TEMPLATES: Template[] = [
  {
    id: 'request-in-code',
    name: 'An HTTP request inside the code',
    category: 'Code & classes',
    description: 'Follows "POST /orders" from the route through controller, service, repository and database table.',
    dsl: `title "An HTTP request inside the code"
direction LR

caller client "Mobile app" comment="Sends the order as JSON over HTTPS"
namespace api "Orders module" {
  endpoint route "POST /orders" comment="The URL + verb the app calls; the framework maps it to a method"
  method controller "OrdersController.create()" comment="Reads the request and turns JSON into an OrderDTO"
  record dto "OrderDTO" comment="Plain data: items, address, payment token. No logic"
  class service "OrderService" comment="Business rules: checks stock, computes the total"
  interface repo "OrderRepository" comment="What the service needs: save(order). The database details stay hidden"
  class pgrepo "PostgresOrderRepository" comment="The real implementation that writes SQL"
}
table orders "orders table" comment="One row per order"

client -> route : HTTPS
route -> controller
controller -> dto
controller -> service
service -> repo
repo -> pgrepo
pgrepo -> orders : SQL

flow "Create an order" color=#0d9488 {
  client -> route "POST /orders {items}" note="The app sends the order to the API"
  route -> controller "create(req)" note="The framework calls the controller method for this route"
  controller -> dto "parse + validate" note="Raw JSON becomes a typed object; bad input stops here"
  controller -> service "placeOrder(dto)" note="The controller hands the real work to the service"
  service -> repo "save(order)" note="The service talks to an interface, not to the database"
  repo -> pgrepo "save(order)" note="At run time the Postgres implementation is plugged in"
  pgrepo -> orders "INSERT INTO orders" note="The row is written to the table"
  client <- route "201 Created" note="The app gets the new order id back"
}
`,
  },
  {
    id: 'classes-objects',
    name: 'Classes, objects and enums',
    category: 'Code & classes',
    description: 'The difference between a class (blueprint), its objects (instances), an interface and an enum.',
    dsl: `title "Classes, objects and enums"
direction LR

interface shape "Shape (interface)" comment="Contract: every shape must have area()"
class circle "Circle (class)" comment="Blueprint: radius + area() = pi r squared"
class square "Square (class)" comment="Blueprint: side + area() = side squared"
object c1 "c1: Circle(r=2)" comment="A real object in memory, built from the Circle class"
object s1 "s1: Square(side=3)" comment="Another object, built from Square"
enum color "Color enum" comment="Only RED, GREEN or BLUE are allowed"
caller main "main()" comment="The program that creates objects and uses them"

circle -> shape : implements
square -> shape : implements
c1 -> circle : instance of
s1 -> square : instance of
main -> c1, s1 : new
c1 -> color : uses

flow "Create objects" color=#6366f1 {
  main -> c1 "new Circle(2)" note="main() builds an object from the Circle blueprint"
  c1 -> circle "instance of" note="c1 has its own radius but shares Circle's code"
  circle -> shape "implements" note="Circle keeps the Shape contract"
  c1 -> color "color = RED" note="The enum restricts the colour to known values"
}

flow "Polymorphism" color=#f59e0b {
  main -> s1 "shape.area()" note="main() only knows it has 'a Shape'"
  s1 -> square "Square.area()" note="At run time the Square version of area() runs"
  square -> shape "same contract" note="Different classes, same method name: that is polymorphism"
}
`,
  },
  {
    id: 'order-state-machine',
    name: 'Order state machine',
    category: 'Code & classes',
    description: 'The life cycle of an order: which events move it from one state to the next.',
    dsl: `title "Order state machine"
direction LR

state draft "Draft" comment="The customer is still adding items"
state placed "Placed" comment="Submitted; waiting for payment"
state paid "Paid" comment="Money received; the warehouse can start"
state shipped "Shipped" comment="On its way to the customer"
state cancelled "Cancelled" comment="Final state: nothing happens after this"
event pay_ok "PaymentSucceeded" comment="Event sent by the payment provider"

draft -> placed : checkout
placed -> pay_ok : wait
pay_ok -> paid
paid -> shipped : dispatch
placed -> cancelled : timeout / cancel

flow "Happy path" color=#22c55e {
  draft -> placed "checkout" note="Checking out freezes the cart into an order"
  placed -> pay_ok "payment" note="The order waits for the payment event"
  pay_ok -> paid "PaymentSucceeded" note="The event moves the order to Paid"
  paid -> shipped "dispatch" note="Only paid orders can be shipped"
}

flow "Cancelled" color=#ef4444 {
  draft -> placed "checkout"
  placed -> cancelled "no payment in 30 min" note="Unpaid orders are cancelled automatically"
}
`,
  },
];
