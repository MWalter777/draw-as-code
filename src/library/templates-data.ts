import type { Template } from './templates';

/**
 * Data modelling: entity-relationship diagrams, database schemas, relational models and data
 * models, written with field blocks ("entity users { id uuid PK }"). Connections carry the
 * cardinality or the foreign key; each flow follows one query or one business event through
 * the tables. Plus data flow diagrams (DFD): external entities, processes and data stores.
 */
export const DATA_MODEL_TEMPLATES: Template[] = [
  {
    id: 'erd-ecommerce',
    name: 'E-commerce ERD',
    category: 'Databases & ERD',
    description: 'Customers, orders, order lines, products, categories and payments, with the cardinality of every relationship.',
    dsl: `title "E-commerce ERD"
direction LR

entity category "Category" comment="Groups products: shoes, shirts…" {
  category_id PK
  name
}
entity product "Product" comment="Something the shop sells" {
  product_id PK
  category_id FK
  name
  price
}
entity customer "Customer" comment="Someone with an account; the email is unique" {
  customer_id PK
  name
  email UK
}
entity order "Order" comment="One purchase by one customer" {
  order_id PK
  customer_id FK
  placed_at
  status
}
entity item "Order line" comment="One product in one order: resolves the many-to-many between orders and products" {
  order_id PK FK
  product_id PK FK
  quantity
  unit_price
}
entity payment "Payment" comment="How the order was paid" {
  payment_id PK
  order_id FK UK
  amount
  method
}

category -> product : 1:N
customer -> order : 1:N places
order -> item : 1:N
product -> item : 1:N
order -> payment : 1:1

flow "Placing an order" color=#10b981 {
  category -> product "browse Shoes" note="One category has many products (1:N)"
  customer -> order "places order #2041" note="A customer can place many orders; each order has one customer"
  order -> item "2 lines" note="Order lines link orders and products: many-to-many through a join entity"
  product -> item "price at purchase time"
  order -> payment "card, $120" note="Exactly one payment per order (1:1)"
}`,
  },
  {
    id: 'erd-university',
    name: 'University ERD',
    category: 'Databases & ERD',
    description: 'Students, courses, enrolments, instructors and departments: a classic entity-relationship model.',
    dsl: `title "University ERD"
direction LR

entity department "Department" comment="An academic department, such as Computer Science" {
  dept_id PK
  name
  building
}
entity instructor "Instructor" comment="Belongs to one department" {
  instructor_id PK
  dept_id FK
  name
}
entity course "Course" comment="Offered by a department, taught by an instructor" {
  course_id PK
  dept_id FK
  instructor_id FK
  title
  credits
}
entity student "Student" comment="Someone studying at the university" {
  student_id PK
  name
  email UK
}
entity enrolment "Enrolment" comment="A student taking a course in a term, with the grade" {
  student_id PK FK
  course_id PK FK
  term PK
  grade
}

department -> instructor : 1:N employs
department -> course : 1:N offers
instructor -> course : 1:N teaches
student -> enrolment : 1:N
course -> enrolment : 1:N

flow "Enrolling in a course" color=#10b981 {
  department -> course "offers Databases 101"
  & department -> instructor "employs Dr. Rao"
  instructor -> course "teaches"
  student -> enrolment "Ana, fall term" note="Enrolment is the associative entity between students and courses"
  course -> enrolment "Databases 101" note="Its key combines student, course and term"
}`,
  },
  {
    id: 'schema-blog',
    name: 'Blog database schema',
    category: 'Databases & ERD',
    description: 'PostgreSQL tables for a blog: users, posts, comments and tags, with column types, keys and the join table.',
    dsl: `title "Blog database schema"
direction LR

table users "users" comment="Authors and readers; the email is unique and required" {
  id bigint PK
  email varchar(255) UK NN
  name text
  created_at timestamptz
}
table posts "posts" comment="Articles; author_id points to users.id" {
  id bigint PK
  author_id bigint FK
  title text NN
  body text
  published_at timestamptz
}
table comments "comments" comment="Replies under a post, written by a user" {
  id bigint PK
  post_id bigint FK
  user_id bigint FK
  body text NN
}
table tags "tags" comment="Topic labels such as “sql” or “design”" {
  id int PK
  name text UK
}
table post_tags "post_tags" comment="Join table: a post has many tags, a tag has many posts" {
  post_id bigint PK FK
  tag_id int PK FK
}

users -> posts : author_id
posts -> comments : post_id
users -> comments : user_id
posts -> post_tags : post_id
tags -> post_tags : tag_id

flow "Loading a post page" color=#10b981 {
  users -> posts "JOIN author" note="SELECT the post and its author through posts.author_id"
  posts -> post_tags "post_id = 42"
  tags -> post_tags "tag names" note="The join table turns many-to-many into two one-to-many links"
  posts -> comments "comments for post 42"
  users -> comments "commenter names"
}`,
  },
  {
    id: 'schema-saas',
    name: 'Multi-tenant SaaS schema',
    category: 'Databases & ERD',
    description: 'Tenants, users, projects, tasks, subscriptions and invoices: every row carries its tenant so customers never see each other’s data.',
    dsl: `title "Multi-tenant SaaS schema"
direction LR

table tenants "tenants" comment="One row per customer company" {
  id uuid PK
  name text NN
  plan text
}
table users "users" comment="Each user belongs to exactly one tenant" {
  id uuid PK
  tenant_id uuid FK NN
  email citext UK
  role text
}
table projects "projects" comment="Owned by a tenant" {
  id uuid PK
  tenant_id uuid FK NN
  name text
}
table tasks "tasks" comment="Belong to a project and can be assigned to a user" {
  id uuid PK
  project_id uuid FK
  assignee_id uuid FK
  title text NN
  done boolean
}
table subscriptions "subscriptions" comment="The plan a tenant pays for" {
  id uuid PK
  tenant_id uuid FK UK
  status text
  renews_at date
}
table invoices "invoices" comment="One per billing period" {
  id uuid PK
  subscription_id uuid FK
  amount_cents int
  paid_at timestamptz
}

tenants -> users : tenant_id
tenants -> projects : tenant_id
projects -> tasks : project_id
users -> tasks : assignee_id
tenants -> subscriptions : tenant_id
subscriptions -> invoices : subscription_id

flow "A user lists their tasks" color=#10b981 {
  tenants -> users "tenant = Acme" note="Every query filters by tenant_id (row-level security)"
  tenants -> projects "Acme's projects only"
  projects -> tasks "open tasks"
  users -> tasks "assigned to me"
}

flow "Monthly billing" color=#f59e0b {
  tenants -> subscriptions "Acme: Pro plan" note="One subscription per tenant (unique tenant_id)"
  subscriptions -> invoices "invoice $490"
}`,
  },
  {
    id: 'relational-library',
    name: 'Library relational model',
    category: 'Databases & ERD',
    description: 'Books, authors, physical copies, members and loans in third normal form, with primary and foreign keys.',
    dsl: `title "Library relational model"
direction LR

table authors "authors" comment="Each author stored once" {
  author_id int PK
  name text
}
table books "books" comment="A title, identified by its ISBN" {
  isbn char(13) PK
  title text NN
  year smallint
}
table book_authors "book_authors" comment="Many-to-many: a book can have several authors" {
  isbn char(13) PK FK
  author_id int PK FK
}
table copies "copies" comment="Each physical copy on the shelf" {
  copy_id int PK
  isbn char(13) FK
  shelf text
}
table members "members" comment="People with a library card" {
  member_id int PK
  name text
  joined date
}
table loans "loans" comment="Who has which copy and until when" {
  loan_id int PK
  copy_id int FK
  member_id int FK
  due date NN
  returned date
}

authors -> book_authors : author_id
books -> book_authors : isbn
books -> copies : isbn
copies -> loans : copy_id
members -> loans : member_id

flow "Borrowing a book" color=#10b981 {
  books -> book_authors "ISBN 978-0…" note="Titles and authors are stored once (normalised)"
  authors -> book_authors "who wrote it"
  books -> copies "which copies exist" note="A book has many copies; each copy is one row"
  copies -> loans "copy 17" note="A loan points at one copy and one member"
  & members -> loans "member 204"
}`,
  },
  {
    id: 'relational-clinic',
    name: 'Clinic relational model',
    category: 'Databases & ERD',
    description: 'Patients, doctors, departments, appointments, prescriptions and medications, linked by foreign keys.',
    dsl: `title "Clinic relational model"
direction LR

table departments "departments" comment="Cardiology, paediatrics…" {
  dept_id int PK
  name text
}
table doctors "doctors" comment="Each doctor works in one department" {
  doctor_id int PK
  dept_id int FK
  name text
}
table patients "patients" comment="Personal data of each patient" {
  patient_id int PK
  name text NN
  birth_date date
}
table appointments "appointments" comment="One patient sees one doctor at a time" {
  appt_id int PK
  patient_id int FK
  doctor_id int FK
  starts_at timestamp
}
table medications "medications" comment="The list of medicines" {
  med_id int PK
  name text UK
}
table prescriptions "prescriptions" comment="A medicine and a dose, written during an appointment" {
  rx_id int PK
  appt_id int FK
  med_id int FK
  dose text
}

departments -> doctors : dept_id
patients -> appointments : patient_id
doctors -> appointments : doctor_id
appointments -> prescriptions : appt_id
medications -> prescriptions : med_id

flow "A visit with a prescription" color=#10b981 {
  departments -> doctors "Cardiology"
  patients -> appointments "Maria, 10:30" note="An appointment joins one patient and one doctor"
  & doctors -> appointments "Dr. Lee"
  appointments -> prescriptions "after the visit"
  medications -> prescriptions "atorvastatin 20 mg" note="Medications are listed once and referenced by id"
}`,
  },
  {
    id: 'datamodel-crm',
    name: 'CRM data model',
    category: 'Databases & ERD',
    description: 'A logical data model for sales: accounts, contacts, opportunities, products and activities, owned by users.',
    dsl: `title "CRM data model"
direction LR

entity user "User (sales rep)" comment="A salesperson who owns accounts" {
  user_id PK
  name
  team
}
entity account "Account" comment="A customer company" {
  account_id PK
  owner_id FK
  name
  industry
}
entity contact "Contact" comment="A person at a customer company" {
  contact_id PK
  account_id FK
  name
  email
}
entity opportunity "Opportunity" comment="A possible deal, moving through stages" {
  opp_id PK
  account_id FK
  stage
  amount
  close_date
}
entity product "Product" comment="What the company sells" {
  product_id PK
  name
  list_price
}
entity activity "Activity" comment="A call, email or meeting" {
  activity_id PK
  contact_id FK
  opp_id FK
  type
  due
}

user -> account : 1:N owns
account -> contact : 1:N
account -> opportunity : 1:N
product -> opportunity : N:M
contact -> activity : 1:N
opportunity -> activity : 1:N

flow "From lead to deal" color=#10b981 {
  user -> account "owns Globex" note="Each account has one owner"
  account -> contact "Jane, CTO"
  account -> opportunity "50 licences"
  product -> opportunity "Pro licence" note="Products and opportunities are many-to-many"
  contact -> activity "demo call"
  & opportunity -> activity "stage: proposal"
}`,
  },
  {
    id: 'datamodel-star',
    name: 'Star schema (data warehouse)',
    category: 'Databases & ERD',
    description: 'A sales fact table surrounded by date, product, store and customer dimensions: the classic analytics model.',
    dsl: `title "Star schema (data warehouse)"
direction LR

entity dim_date "dim_date" comment="Date dimension: day, month, quarter" {
  date_key int PK
  date date
  month
  quarter
}
entity dim_product "dim_product" comment="Product dimension: name and category" {
  product_key int PK
  name
  category
}
entity fact_sales "fact_sales" comment="One row per sale; numbers to add up, keys to slice by" {
  date_key int FK
  product_key int FK
  store_key int FK
  customer_key int FK
  quantity int
  revenue decimal(10,2)
}
entity dim_store "dim_store" comment="Store dimension: city and region" {
  store_key int PK
  city
  region
}
entity dim_customer "dim_customer" comment="Customer dimension: segment and country" {
  customer_key int PK
  segment
  country
}

dim_date -> fact_sales : 1:N
dim_product -> fact_sales : 1:N
fact_sales -> dim_store : N:1
fact_sales -> dim_customer : N:1

flow "Revenue by region per quarter" color=#10b981 {
  dim_date -> fact_sales "Q3 2026" note="Dimensions filter and group; the fact table holds the numbers"
  & dim_product -> fact_sales "category = Shoes"
  fact_sales -> dim_store "GROUP BY region"
  fact_sales -> dim_customer "segment = retail"
}`,
  },
  {
    id: 'dfd-online-order',
    name: 'Online order (data flow diagram)',
    category: 'Data',
    description: 'A level-1 DFD: the customer, bank and warehouse outside; order, payment and fulfilment processes; order and customer stores.',
    dsl: `title "Online order (data flow diagram)"
direction LR

extentity customer "Customer" comment="External entity: sends orders, receives notices"
process take "1.0 Take order" comment="Process 1.0: turns order details into an order"
datastore orders "D1 Orders" comment="Data store: every order"
datastore customers "D2 Customers" comment="Data store: names and addresses"
process charge "2.0 Take payment" comment="Process 2.0: asks the bank for the money"
extentity bank "Bank" comment="External entity: approves or declines the card"
process fulfil "3.0 Fulfil order" comment="Process 3.0: gets paid orders shipped"
extentity warehouse "Warehouse" comment="External entity: picks and ships the goods"

customer -> take : order details
take -> customers : customer record
take -> orders : new order
take -> charge : amount due
charge -> bank : card charge
orders -> fulfil : paid order lines
charge -> fulfil : payment OK
fulfil -> warehouse : pick list
fulfil -> customer : shipping notice

flow "An order's data" color=#10b981 {
  customer -> take "order details" note="DFDs show where data goes, not when or who"
  take -> customers "name, address"
  & take -> orders "new order" note="Data stores hold data between processes"
  take -> charge "amount due"
  charge -> bank "card charge"
  charge <- bank "authorisation"
  charge -> fulfil "payment OK"
  orders -> fulfil "order lines"
  fulfil -> warehouse "pick list"
  fulfil -> customer "shipping notice" note="Data leaves the system to an external entity"
}`,
  },
  {
    id: 'dfd-payroll',
    name: 'Payroll (data flow diagram)',
    category: 'Data',
    description: 'Timesheets in, payslips, bank transfers and tax reports out: a payroll system as a data flow diagram.',
    dsl: `title "Payroll (data flow diagram)"
direction LR

extentity employee "Employee" comment="External entity: sends hours, receives payslips"
process record "1.0 Record hours" comment="Process 1.0: stores the hours worked"
datastore timesheets "D1 Timesheets" comment="Data store: hours per employee and month"
datastore staff "D2 Employees" comment="Data store: salary and tax details"
process calc "2.0 Calculate pay" comment="Process 2.0: gross pay, tax, net pay"
datastore payslips "D3 Payslips" comment="Data store: every payslip issued"
process pay "3.0 Pay and report" comment="Process 3.0: sends money and reports"
extentity bank "Bank" comment="External entity: makes the transfers"
extentity tax "Tax office" comment="External entity: receives the tax withheld"

employee -> record : hours worked
record -> timesheets : timesheet
timesheets -> calc : approved hours
staff -> calc : salary, tax code
calc -> payslips : payslip
payslips -> pay : net pay
pay -> bank : transfer
pay -> tax : tax report
pay -> employee : payslip

flow "Month-end payroll" color=#10b981 {
  employee -> record "160 h"
  record -> timesheets "timesheet May"
  timesheets -> calc "approved hours"
  & staff -> calc "rate, tax code" note="Processes turn input data into new data"
  calc -> payslips "payslip"
  payslips -> pay "net pay"
  pay -> bank "transfer"
  & pay -> tax "withholding report"
  pay -> employee "payslip PDF"
}`,
  },
];
