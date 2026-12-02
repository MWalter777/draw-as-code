import type { Template } from './templates';

/**
 * UML: use case diagrams, a class diagram and an activity diagram. Use case diagrams: actors outside a system boundary, use cases (ellipses) inside it.
 * Dashed arrows labelled «include» point from a use case to a step it always runs; «extend»
 * points from an optional step to the use case it extends. Each flow plays one scenario.
 */
export const USECASE_TEMPLATES: Template[] = [
  {
    id: 'usecase-shop',
    name: 'Online shop use cases',
    category: 'UML',
    description: 'What customers and admins do with an online shop: browse, check out, pay, track orders, manage the catalog.',
    dsl: `title "Online shop: use cases"
direction LR

actor customer "Customer" comment="Someone buying from the shop"
actor admin "Shop admin" comment="Staff who keep the catalog and orders up to date"
system shop "Online shop" {
  usecase browse "Browse products" comment="Look through categories and product pages"
  usecase search "Search catalog" comment="Find products by name or keyword"
  usecase checkout "Check out" comment="Turn the cart into an order"
  usecase pay "Pay" comment="Always part of checking out («include»)"
  usecase coupon "Apply coupon" comment="Optional during checkout («extend»)"
  usecase track "Track order" comment="See where a shipped order is"
  usecase manage "Manage products" comment="Add, edit and remove products"
  usecase refund "Refund order" comment="Give the money back for a returned order"
}
actor psp "Payment provider" comment="Another system: the card processor (an actor too)"

customer -> browse
customer -> search
customer -> checkout
customer -> track
admin -> manage
admin -> refund
checkout ~> pay : «include»
coupon ~> checkout : «extend»
search ~> browse : «extend»
pay -> psp
refund -> psp

flow "Customer checks out" color=#2563eb {
  customer -> browse "Look around" note="The customer starts a use case: an actor always does"
  customer -> search "Running shoes"
  search -> browse "«extend»" note="Searching extends browsing: an optional way in"
  customer -> checkout "Check out" note="Check out is the goal the customer wants to reach"
  coupon -> checkout "SAVE10" note="«extend»: an optional step that only happens sometimes"
  checkout -> pay "«include»" note="«include»: every checkout runs Pay"
  pay -> psp "Charge card" note="The payment provider is an actor too: a system outside ours"
  customer <- checkout "Order confirmed"
  customer -> track "Where is it?" note="Later, the same actor reaches another goal"
}

flow "Admin at work" color=#f59e0b {
  admin -> manage "Restock shoes" note="A different actor with different goals"
  admin -> refund "Refund #1042"
  refund -> psp "Return the money"
  admin <- refund "Refunded"
}`,
  },
  {
    id: 'usecase-atm',
    name: 'ATM use cases',
    category: 'UML',
    description: 'The classic UML example: customers withdraw and deposit, every action includes signing in with a card and PIN.',
    dsl: `title "ATM: use cases"
direction LR

actor customer "Bank customer" comment="Has a card and a PIN"
actor tech "Technician" comment="Services the machine"
system atm "ATM" {
  usecase withdraw "Withdraw cash" comment="Take money out of the account"
  usecase balance "Check balance" comment="See how much is in the account"
  usecase deposit "Deposit cash" comment="Put money into the account"
  usecase auth "Authenticate" comment="Insert the card and type the PIN; included in every customer use case"
  usecase receipt "Print receipt" comment="Optional, at the end of a withdrawal («extend»)"
  usecase refill "Refill cash" comment="Load new banknotes"
}
actor bank "Bank system" comment="The bank's core system that holds the accounts"

customer -> withdraw
customer -> balance
customer -> deposit
tech -> refill
withdraw ~> auth : «include»
balance ~> auth : «include»
deposit ~> auth : «include»
receipt ~> withdraw : «extend»
auth -> bank
withdraw -> bank
deposit -> bank

flow "Withdraw cash" color=#2563eb {
  customer -> withdraw "Withdraw $100" note="The customer starts the use case"
  withdraw -> auth "«include»" note="Withdrawing always includes signing in"
  auth -> bank "Check card and PIN"
  auth <- bank "PIN correct"
  withdraw -> bank "Debit $100" note="The bank system approves and records the withdrawal"
  receipt -> withdraw "Yes, print it" note="«extend»: only if the customer asks for a receipt"
  customer <- withdraw "Cash"
}

flow "Check balance, then deposit" color=#8b5cf6 {
  customer -> balance "Check balance"
  balance -> auth "«include»" note="Same included step, reused by every customer use case"
  auth -> bank "Card and PIN OK?"
  customer -> deposit "Deposit $250"
  deposit -> auth "«include»"
  deposit -> bank "Credit $250"
  customer <- deposit "New balance"
}

flow "Technician refills" color=#10b981 {
  tech -> refill "Load banknotes" note="Not every actor is a customer: staff have use cases too"
  tech <- refill "Cassettes full"
}`,
  },
  {
    id: 'usecase-booking',
    name: 'Hotel booking use cases',
    category: 'UML',
    description: 'Guests search, book and cancel rooms; the front desk checks them in and out; payments go to an outside gateway.',
    dsl: `title "Hotel booking: use cases"
direction LR

actor guest "Guest" comment="Someone booking or staying at the hotel"
actor desk "Receptionist" comment="Front desk staff"
system hotel "Hotel booking system" {
  usecase search "Search rooms" comment="Pick dates and see free rooms"
  usecase book "Book room" comment="Reserve a room for given dates"
  usecase extras "Add breakfast" comment="Optional extra while booking («extend»)"
  usecase deposit "Pay deposit" comment="Always part of booking («include»)"
  usecase confirm "Send confirmation" comment="Email the booking details («include»)"
  usecase cancel "Cancel booking" comment="Free the room and refund by the policy"
  usecase checkin "Check in" comment="Hand over the key"
  usecase checkout "Check out" comment="Settle the bill and close the stay"
}
actor gateway "Payment gateway" comment="Outside system that takes card payments"

guest -> search
guest -> book
guest -> cancel
desk -> checkin
desk -> checkout
book ~> deposit : «include»
book ~> confirm : «include»
extras ~> book : «extend»
deposit -> gateway
cancel -> gateway : refund
checkout -> gateway

flow "Guest books a room" color=#2563eb {
  guest -> search "12–14 May" note="The guest looks for free rooms first"
  guest -> book "Double room"
  extras -> book "Breakfast" note="«extend»: added only if the guest wants it"
  book -> deposit "«include»" note="«include»: every booking takes a deposit"
  deposit -> gateway "Charge $60"
  & book -> confirm "«include»" note="…and always sends a confirmation"
  guest <- book "Booked!"
}

flow "Guest cancels" color=#f43f5e {
  guest -> cancel "Cancel booking" note="Plans changed: the guest cancels"
  cancel -> gateway "Refund deposit" note="The refund follows the hotel's policy"
  guest <- cancel "Cancelled"
}

flow "Stay at the hotel" color=#8b5cf6 {
  desk -> checkin "Room 214" note="Another actor: the receptionist runs check-in and check-out"
  desk -> checkout "Final bill"
  checkout -> gateway "Charge the rest"
  desk <- checkout "Paid"
}`,
  },
  {
    id: 'uml-class-library',
    name: 'Library system (UML class diagram)',
    category: 'UML',
    description: 'Classes with attributes and methods, an interface, and the associations between books, copies, members and loans.',
    dsl: `title "Library system (UML class diagram)"
direction LR

class book "Book" comment="A title in the catalogue; it knows its physical copies" {
  isbn String
  title String
  copies() List
}
class copy "Copy" comment="One physical copy of a book, with its own barcode" {
  barcode String
  isAvailable() bool
}
class member "Member" comment="A library member who can borrow copies" {
  name String
  borrow(copy) Loan
}
interface notifiable "«interface» Notifiable" comment="An interface: anything that can receive reminders" {
  notify(message) void
}
class loan "Loan" comment="Links one copy to one member until it is returned" {
  due Date
  returned Date
  isLate() bool
}

book -> copy : 1 to *
member -> loan : 1 to *
copy -> loan : 1 to 0..1
member ~> notifiable : implements

flow "member.borrow(copy)" color=#2563eb {
  book -> copy "copies()" note="Associations show which objects know each other, with multiplicities"
  copy -> loan "isAvailable() = true"
  member -> loan "borrow(copy) creates a Loan" note="One member has many loans; one copy has at most one open loan"
  member -> notifiable "notify(\\"Due on 12 May\\")" note="Dashed arrow: Member implements the Notifiable interface"
}`,
  },
  {
    id: 'uml-activity-checkout',
    name: 'Checkout (UML activity diagram)',
    category: 'UML',
    description: 'An activity diagram with a decision and a fork/join: charge the card and reserve stock at the same time.',
    dsl: `title "Checkout (UML activity diagram)"
direction TB

start buy "Customer clicks Buy" comment="Initial node: the activity starts here"
process validate "Validate cart" comment="Prices, quantities and address are checked"
decision stock "All items in stock?" comment="Decision node: the guard on each arrow picks the path"
end sorry "Show 'out of stock'" comment="Final node of the failure path"
parallel fork "Fork" comment="Fork bar: the flow splits into parallel actions"
process charge "Charge card" comment="Payment runs in parallel with the stock reservation"
process reserve "Reserve stock" comment="Items are held so nobody else buys them"
parallel join "Join" comment="Join bar: waits for every incoming action"
process confirm "Send confirmation" comment="Email with the order number and the receipt"
end done "Order placed" comment="Final node: the activity ends"

buy -> validate
validate -> stock
stock -> sorry : no
stock -> fork : yes
fork -> charge
fork -> reserve
charge -> join
reserve -> join
join -> confirm
confirm -> done

flow "Successful checkout" color=#2563eb {
  buy -> validate
  validate -> stock
  stock -> fork "yes"
  fork -> charge note="Fork: both actions run at the same time"
  & fork -> reserve
  charge -> join
  & reserve -> join note="Join: continue only when both are finished"
  join -> confirm
  confirm -> done
}

flow "Out of stock" color=#f43f5e {
  validate -> stock
  stock -> sorry "no"
}`,
  },
];
