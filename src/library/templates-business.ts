import type { Template } from './templates';

/**
 * Business: BPMN processes (pools, lanes, events, gateways), swimlane diagrams, process maps
 * and workflows. Plus general-purpose flowcharts. Each flow plays one real path through the
 * process, so pressing Play shows who does what, in which order.
 */
export const BUSINESS_TEMPLATES: Template[] = [
  {
    id: 'bpmn-order',
    name: 'Order fulfilment (BPMN)',
    category: 'Business',
    description: 'A BPMN process across sales, warehouse and finance: check the order, then pick and invoice in parallel, ship.',
    dsl: `title "Order fulfilment (BPMN)"
direction LR

pool shop "Online shop" {
  lane sales "Sales" {
    startevent received "Order received" comment="The process starts when a customer places an order"
    task check "Check order" comment="Address, stock and payment are checked"
    xor paid "Payment OK?" comment="Exclusive gateway: exactly one path continues"
    msgevent notify "Notify customer" comment="An email explains why the order stopped"
    endevent cancelled "Order cancelled" comment="End event of the failure path"
  }
  lane warehouse "Warehouse" {
    parallel split "Split" comment="Parallel gateway: the next paths run at the same time"
    task pick "Pick and pack" comment="Items are collected from the shelves"
    parallel join "Join" comment="Waits until both paths are done"
    task ship "Ship parcel" comment="The parcel goes to the carrier with its label"
    endevent shipped "Order shipped" comment="End event: the happy outcome"
  }
  lane finance "Finance" {
    task invoice "Send invoice" comment="Runs while the warehouse is packing"
  }
}

received -> check
check -> paid
paid -> split : yes
paid -> notify : no
notify -> cancelled
split -> pick
split -> invoice
pick -> join
invoice -> join
join -> ship
ship -> shipped

flow "Paid order" color=#0891b2 {
  received -> check "Order #2041" note="The start event: a customer has placed an order"
  check -> paid
  paid -> split "yes" note="Payment went through, so the order moves to the warehouse"
  split -> pick "pick list" note="The parallel gateway starts two paths at once"
  & split -> invoice "invoice data"
  pick -> join "packed"
  & invoice -> join "invoiced" note="The join waits for both paths before continuing"
  join -> ship
  ship -> shipped "tracking number"
}

flow "Payment fails" color=#f43f5e {
  received -> check
  check -> paid
  paid -> notify "no" note="Only one path leaves an exclusive gateway: here, the failure path"
  notify -> cancelled "email sent"
}`,
  },
  {
    id: 'bpmn-loan',
    name: 'Loan approval (BPMN)',
    category: 'Business',
    description: 'Two pools that exchange messages: a customer applies, the bank reviews, scores the risk and sends an offer or a rejection.',
    dsl: `title "Loan approval (BPMN)"
direction LR

pool customer "Customer" {
  startevent need "Needs a loan" comment="Start event in the customer’s own pool"
  task apply "Fill in application" comment="The customer sends income, ID and the amount needed"
  msgevent decision "Receives decision" comment="Message event: the customer waits for the bank’s answer"
}
pool bank "Bank" {
  lane officer "Loan officer" {
    msgevent received "Application received" comment="A message from the customer's pool starts the bank's process"
    task review "Review documents" comment="The officer checks that every document is valid"
    xor complete "Complete?" comment="Are all the papers there?"
    task missing "Ask for missing papers" comment="A message goes back to the customer asking for papers"
    task offer "Prepare offer" comment="Amount, rate and term are written into an offer"
    endevent sent "Offer sent" comment="End event: the bank’s part is done"
  }
  lane risk "Risk team" {
    task score "Credit scoring" comment="Income, debts and history give a risk score"
    xor ok "Score OK?" comment="Exclusive gateway on the risk score"
    endevent rejected "Rejected" comment="End event: too risky to lend"
  }
}

need -> apply
apply ~> received : application
received -> review
review -> complete
complete -> score : yes
complete -> missing : no
missing ~> apply : missing papers
score -> ok
ok -> offer : yes
ok -> rejected : no
offer -> sent
sent ~> decision : offer letter
rejected ~> decision : rejection

flow "Approved" color=#0891b2 {
  need -> apply note="The customer's own process: they need money"
  apply -> received "application" note="Dashed arrows between pools are messages"
  received -> review
  review -> complete
  complete -> score "yes"
  score -> ok "score 720"
  ok -> offer "yes"
  offer -> sent
  sent -> decision "offer letter" note="The decision travels back to the customer as a message"
}

flow "Missing papers, then rejected" color=#f43f5e {
  received -> review
  review -> complete
  complete -> missing "no" note="Something is missing: the officer asks for it"
  missing -> apply "send payslips"
  apply -> received "resubmitted"
  review -> complete
  complete -> score "yes"
  score -> ok "score 540"
  ok -> rejected "no" note="Too risky: the process ends with a rejection"
  rejected -> decision "rejection"
}`,
  },
  {
    id: 'swimlane-onboarding',
    name: 'Employee onboarding (swimlane)',
    category: 'Business',
    description: 'Who does what before a new hire’s first day: HR, IT, the manager and the new hire each in their own lane.',
    dsl: `title "Employee onboarding (swimlane)"
direction LR

lane hr "HR" {
  start signed "Offer signed" comment="The process starts when the candidate signs the offer"
  process contract "Send contract and forms" comment="HR sends the contract, tax and bank forms"
  process payroll "Add to payroll" comment="Salary and bank details go into payroll"
}
lane newhire "New hire" {
  process forms "Return signed forms" comment="The new hire signs and returns everything"
  end ready "Ready to work" comment="The new hire can start working on day one"
}
lane it "IT" {
  process laptop "Prepare laptop" comment="IT sets up a laptop for the role"
  process accounts "Create accounts" comment="Email, chat and the tools for the role"
}
lane manager "Manager" {
  process plan "Plan the first week" comment="Meetings, first tasks and people to meet"
  process buddy "Assign a buddy" comment="A colleague who answers the everyday questions"
  process welcome "Day-one welcome" comment="The manager welcomes the new hire and hands over the laptop"
}

signed -> contract
signed -> plan
contract -> forms
forms -> payroll
forms -> laptop
laptop -> accounts
plan -> buddy
accounts -> welcome
buddy -> welcome
payroll -> welcome
welcome -> ready

flow "Ready for day one" color=#0891b2 {
  signed -> contract note="Each lane is one role: you can read who does every step"
  & signed -> plan "start date" note="The manager starts planning at the same time"
  contract -> forms "contract + forms"
  plan -> buddy
  forms -> payroll "bank details"
  & forms -> laptop "role and start date" note="Signed forms unblock both HR and IT"
  laptop -> accounts
  accounts -> welcome "login details"
  & buddy -> welcome
  payroll -> welcome
  welcome -> ready note="Everything is in place before the first morning"
}`,
  },
  {
    id: 'swimlane-support',
    name: 'Support ticket (swimlane)',
    category: 'Business',
    description: 'A customer reports a problem; support answers known issues and escalates the rest to engineering.',
    dsl: `title "Support ticket (swimlane)"
direction LR

lane customer "Customer" {
  start report "Reports a problem" comment="The customer opens a ticket by email or chat"
  end solved "Problem solved" comment="The customer confirms that it works"
}
lane agent "Support agent" {
  process triage "Triage ticket" comment="Read it, set the priority, find similar tickets"
  decision known "Known issue?" comment="Is there already a fix in the knowledge base?"
  process answer "Send the fix steps" comment="Support replies with the steps or the release note"
  process escalate "Escalate to engineering" comment="The ticket moves to engineering with all the details"
}
lane eng "Engineering" {
  process investigate "Investigate" comment="Engineers reproduce the problem and find the cause"
  process fix "Ship a fix" comment="The fix is tested and released"
}

report -> triage
triage -> known
known -> answer : yes
known -> escalate : no
escalate -> investigate
investigate -> fix
fix -> answer : fix released
answer -> solved

flow "Known issue" color=#0891b2 {
  report -> triage "ticket #881"
  triage -> known
  known -> answer "yes" note="A known issue: support can answer straight away"
  answer -> solved "steps to fix it"
}

flow "Needs a fix" color=#f59e0b {
  report -> triage "ticket #882"
  triage -> known
  known -> escalate "no" note="Unknown: the ticket crosses into the engineering lane"
  escalate -> investigate "logs + steps to reproduce"
  investigate -> fix "root cause found"
  fix -> answer "fix released" note="Support closes the loop with the customer"
  answer -> solved
}`,
  },
  {
    id: 'process-procure-to-pay',
    name: 'Procure-to-pay (process map)',
    category: 'Business',
    description: 'From a need to a paid supplier: requisition, approval, purchase order, goods receipt, three-way match and payment.',
    dsl: `title "Procure-to-pay (process map)"
direction LR

startevent need "Need identified" comment="Someone in the company needs to buy something"
task request "Raise requisition" comment="The employee fills in what, how many and why"
dataobject req "Purchase requisition" comment="Document: the request for approval"
xor approved "Approved?" comment="The budget owner decides"
endevent rejected "Request rejected" comment="End: the purchase does not happen"
task order "Create purchase order" comment="Purchasing sends the order to the supplier"
dataobject po "Purchase order" comment="Document: what was ordered, at what price"
task receive "Receive goods" comment="The goods arrive and are counted"
dataobject grn "Goods receipt" comment="Document: proof of what was received"
task match "Three-way match" comment="Purchase order, goods receipt and invoice must agree"
task pay "Pay supplier" comment="Accounts payable pays the invoice"
endevent done "Supplier paid" comment="End: the supplier has been paid"

need -> request
request -> req
req -> approved
approved -> order : yes
approved -> rejected : no
order -> po
po -> receive
receive -> grn
grn -> match
po ~> match : PO
match -> pay
pay -> done

flow "Happy path" color=#0891b2 {
  need -> request "new laptops" note="A process map shows the steps and the documents they produce"
  request -> req
  req -> approved
  approved -> order "yes"
  order -> po "PO-1182"
  po -> receive
  receive -> grn "10 laptops received"
  grn -> match
  & po -> match "PO-1182" note="The match compares the order with what arrived and the invoice"
  match -> pay "invoice OK"
  pay -> done
}

flow "Rejected" color=#f43f5e {
  need -> request
  request -> req
  req -> approved
  approved -> rejected "no" note="Over budget: the request stops here"
}`,
  },
  {
    id: 'process-hiring',
    name: 'Hiring process (process map)',
    category: 'Business',
    description: 'From an approved vacancy to a hire: post the job, wait for applicants, screen, interview, offer, with the loops back.',
    dsl: `title "Hiring process (process map)"
direction LR

startevent vacancy "Vacancy approved" comment="The budget for a new role is approved"
task describe "Write job description" comment="Duties, skills and salary range"
task post "Post the job" comment="On the careers page and job boards"
timer wait "Wait 2 weeks" comment="Applications come in"
task screen "Screen CVs" comment="Recruiters shortlist the best CVs"
subprocess interview "Interview rounds" comment="Phone screen, technical and team interviews"
xor hire "Hire?" comment="The hiring team decides after the interviews"
task offer "Make an offer" comment="Salary, start date and conditions"
xor accepted "Accepted?" comment="Does the candidate say yes?"
endevent hired "Hired" comment="End: the role is filled"

vacancy -> describe
describe -> post
post -> wait
wait -> screen
screen -> interview
interview -> hire
hire -> offer : yes
hire -> post : no
offer -> accepted
accepted -> hired : yes
accepted -> post : no

flow "Hire" color=#0891b2 {
  vacancy -> describe
  describe -> post
  post -> wait note="A timer event: the process waits"
  wait -> screen "84 CVs"
  screen -> interview "6 candidates"
  interview -> hire
  hire -> offer "yes"
  offer -> accepted
  accepted -> hired "yes"
}

flow "Back to posting" color=#f59e0b {
  interview -> hire
  hire -> post "not a fit" note="Gateways can loop back to an earlier step"
  post -> wait
  wait -> screen
  offer -> accepted
  accepted -> post "declined"
}`,
  },
  {
    id: 'workflow-content',
    name: 'Content approval workflow',
    category: 'Business',
    description: 'A draft goes through editorial review, revisions and an optional legal check before it is published.',
    dsl: `title "Content approval workflow"
direction LR

start draft "Draft written" comment="The writer finishes a first version"
process submit "Submit for review" comment="The draft enters the review queue"
process review "Editor reviews" comment="Checks accuracy, tone and style"
decision approved "Approved?" comment="Decision: ready, or changes needed?"
process revise "Revise draft" comment="The writer applies the editor’s notes"
decision legal "Needs a legal check?" comment="Claims, prices or personal data"
process legalreview "Legal review" comment="Legal checks claims and personal data"
process publish "Publish" comment="The article is scheduled or published"
end live "Live on the site" comment="Readers can see it"

draft -> submit
submit -> review
review -> approved
approved -> revise : no
revise -> submit
approved -> legal : yes
legal -> legalreview : yes
legal -> publish : no
legalreview -> publish
publish -> live

flow "Straight to publish" color=#0891b2 {
  draft -> submit
  submit -> review
  review -> approved
  approved -> legal "yes"
  legal -> publish "no"
  publish -> live
}

flow "Changes, then legal" color=#f59e0b {
  review -> approved
  approved -> revise "no" note="The editor asks for changes: the draft goes round again"
  revise -> submit "v2"
  submit -> review
  review -> approved
  approved -> legal "yes"
  legal -> legalreview "yes" note="It mentions prices, so legal checks it first"
  legalreview -> publish
  publish -> live
}`,
  },
  {
    id: 'workflow-expense',
    name: 'Expense approval workflow',
    category: 'Business',
    description: 'An employee submits a receipt; the manager checks the policy, finance checks it and large amounts need CFO sign-off.',
    dsl: `title "Expense approval workflow"
direction LR

lane employee "Employee" {
  start spent "Expense paid" comment="The employee paid for something for work"
  process submit "Submit receipt" comment="A photo of the receipt and the reason"
  end repaid "Reimbursed" comment="The money is back in the employee’s account"
}
lane manager "Manager" {
  decision policy "Within policy?" comment="Allowed category, amount and receipt attached?"
  process reject "Reject with a reason" comment="Goes back to the employee with a reason"
}
lane finance "Finance" {
  process check "Check receipt" comment="Finance checks the receipt against the claim"
  decision large "Over $500?" comment="Big amounts need one more signature"
  process cfo "CFO sign-off" comment="The CFO approves large expenses"
  process pay "Pay with next salary" comment="Added to the next payslip"
}

spent -> submit
submit -> policy
policy -> check : yes
policy -> reject : no
reject -> submit : fix it
check -> large
large -> cfo : yes
large -> pay : no
cfo -> pay
pay -> repaid

flow "Small expense" color=#0891b2 {
  spent -> submit "taxi $38"
  submit -> policy
  policy -> check "yes"
  check -> large
  large -> pay "no"
  pay -> repaid
}

flow "Rejected, then large" color=#f59e0b {
  submit -> policy "flight $740"
  policy -> reject "no" note="No receipt attached: it goes back to the employee"
  reject -> submit "add the receipt"
  submit -> policy
  policy -> check "yes"
  check -> large
  large -> cfo "yes" note="Big amounts need one more signature"
  cfo -> pay
  pay -> repaid
}`,
  },
  {
    id: 'flowchart-password-reset',
    name: 'Password reset flowchart',
    category: 'Flowcharts',
    description: 'Every branch of a safe password reset: unknown emails, expired links and weak passwords.',
    dsl: `title "Password reset flowchart"
direction TB

start forgot "Forgot password" comment="The user clicks “Forgot password”"
io email "Enter email" comment="Input: the email address"
decision exists "Account exists?" comment="Is there an account with this email?"
process send "Email a reset link" comment="A single-use link that expires"
process same "Show the same message" comment="Never reveal whether an email has an account"
end inbox "Check your inbox" comment="The same message is shown in both cases"
io open "Open the link" comment="The user clicks the link in the email"
decision valid "Link still valid?" comment="Not used yet and not expired?"
end expired "Ask for a new link" comment="End: the user has to start again"
io newpw "Enter new password" comment="Input: the new password, twice"
decision strong "Strong enough?" comment="Length and known-leaked password checks"
process save "Save the new hash" comment="Only a slow hash of the password is stored"
end done "Signed in" comment="End: the user is signed in"

forgot -> email
email -> exists
exists -> send : yes
exists -> same : no
same -> inbox
send -> open
open -> valid
valid -> newpw : yes
valid -> expired : no
newpw -> strong
strong -> newpw : no
strong -> save : yes
save -> done

flow "Reset" color=#6366f1 {
  forgot -> email
  email -> exists
  exists -> send "yes"
  send -> open "link valid 30 min"
  open -> valid
  valid -> newpw "yes"
  newpw -> strong
  strong -> newpw "no" note="Too short: ask again"
  newpw -> strong
  strong -> save "yes"
  save -> done
}

flow "Unknown email or old link" color=#f43f5e {
  email -> exists
  exists -> same "no" note="Same message as for a real account, so attackers learn nothing"
  same -> inbox
  open -> valid
  valid -> expired "no"
}`,
  },
  {
    id: 'flowchart-wifi',
    name: 'Wi-Fi troubleshooting flowchart',
    category: 'Flowcharts',
    description: 'A classic help-desk flowchart: check the router, other devices, restart, reboot, then call the provider.',
    dsl: `title "Wi-Fi troubleshooting flowchart"
direction TB

start offline "No internet" comment="Start: no pages load"
decision lights "Router lights on?" comment="First check: does the router have power?"
process power "Plug in and power on" comment="Check the cable and the switch"
decision others "Other devices online?" comment="Is it just this device or everything?"
process restart "Restart your device" comment="Turn the device off and on, or Wi-Fi off and on"
decision works "Working now?" comment="Check after the restart"
process reboot "Reboot the router" comment="Unplug for 30 seconds, then plug back in"
decision works2 "Working now?" comment="Check after the reboot"
end online "Back online" comment="End: problem solved"
end call "Call your provider" comment="End: the problem is probably on the provider’s side"

offline -> lights
lights -> power : no
power -> lights
lights -> others : yes
others -> restart : yes
others -> reboot : no
restart -> works
works -> online : yes
works -> reboot : no
reboot -> works2
works2 -> online : yes
works2 -> call : no

flow "Device problem" color=#6366f1 {
  offline -> lights
  lights -> others "yes"
  others -> restart "yes" note="Others work, so the problem is this device"
  restart -> works
  works -> online "yes"
}

flow "Router problem" color=#f59e0b {
  offline -> lights
  lights -> power "no"
  power -> lights
  lights -> others "yes"
  others -> reboot "no" note="Nothing works: the router is the suspect"
  reboot -> works2
  works2 -> call "no"
}

flow "Restart did not help" color=#10b981 {
  works -> reboot "no"
  reboot -> works2
  works2 -> online "yes"
}`,
  },
];
