# DBMS Notes – Retail Sales Analysis (Superstore)

Source data: `orders.csv` (9,994 lines x 21 columns), `people.csv`, `returns.csv`.
Database: `retail_sales` (MySQL). Files: `sql/schema.sql`, `sql/data.sql`, `sql/queries.sql`.

## 1. Functional dependencies (checked on the real data)

| # | Functional dependency | Meaning |
|---|---|---|
| F1 | Row ID → every column | each line in the file is unique |
| F2 | Order ID → Order Date, Ship Date, Ship Mode, Customer ID, City, State, Postal Code, Country | order-level facts |
| F3 | Customer ID → Customer Name, Segment | customer facts |
| F4 | Product ID → Sub-Category, Product Name* | product facts |
| F5 | Sub-Category → Category | each sub-category is in one category |
| F6 | State → Region | each state is in one region |
| F7 | Region → Manager (Person) | one manager per region |
| F8 | Postal Code → State | holds in this data |

*32 Product IDs appear with two different names in the file, so F4 is not perfect for the name. Cleaning rule: keep the most frequent name per Product ID.
NOT dependencies: Customer ID → State (customers order from many states, so location belongs to the order); (Order ID, Product ID) is not unique (8 repeated pairs), so we use Row ID as the line key.

## 2. Normalization steps

**Unnormalized table:** `orders.csv` (one flat table, one row per order line).

**1NF** – every cell holds one atomic value, there are no repeating groups, and every row is identified by a key. Key chosen: `Row ID`. (For the teaching steps below, think of the key as (Order ID, Product ID).)

**2NF** – remove partial dependencies (attributes that depend on only part of the key):
- Order ID → order facts, customer, location: moved to `orders`.
- Product ID → product facts: moved to `products`.
- What is left in `order_items`: Quantity, Sales, Discount, Profit (they depend on the whole line).

**3NF** – remove transitive dependencies (A → B → C):
- Order → Customer ID → Name, Segment: moved to `customers`.
- Order → State → Region → Manager: split into `locations`, `states`, `regions`.
- Product → Sub-Category → Category: moved to `sub_categories`.
- Returns: one row per returned order in `order_returns`.

**BCNF** – every determinant must be a candidate key. All 9 tables pass, except one point: in `locations`, Postal Code → State holds in the data, but postal_code alone is not a key. So `locations` is in 3NF (State is part of a candidate key) but strictly not in BCNF. The policy asks for at least 3NF, so we stop here and explain this honestly in the viva.

## 3. Final tables, keys, relationships

| Table | Primary key | Foreign keys | Candidate / unique keys |
|---|---|---|---|
| regions | region_name | – | manager_name (UNIQUE) |
| states | state_name | region_name → regions | – |
| locations | location_id | state_name → states | (city, state_name, postal_code) UNIQUE |
| customers | customer_id | – | – |
| sub_categories | sub_category_id | – | sub_category_name UNIQUE |
| products | product_id | sub_category_id → sub_categories | – |
| orders | order_id | customer_id → customers; location_id → locations | – |
| order_items | order_item_id (= Row ID) | order_id → orders; product_id → products | – |
| order_returns | order_id | order_id → orders | – |

**Constraints used:** PRIMARY KEY, FOREIGN KEY, NOT NULL, UNIQUE, CHECK (segment, category, ship_mode, ship_date >= order_date, quantity > 0, sales >= 0, discount 0 to 1, postal code length, returned = 'Yes'), DEFAULT (country = 'United States', discount = 0.00, returned = 'Yes').

## 4. Cardinality and participation (shown on the ER diagram)

| Relationship | Cardinality | Participation |
|---|---|---|
| regions – states | 1 : N | state must have a region (total); region may have no states (partial) |
| states – locations | 1 : N | location must have a state (total) |
| locations – orders | 1 : N | order must have a location (total) |
| customers – orders | 1 : N | order must have a customer (total); customer may have no orders (partial) |
| orders – order_items | 1 : N | item must belong to an order (total) |
| products – order_items | 1 : N | item must have a product (total) |
| sub_categories – products | 1 : N | product must have a sub-category (total) |
| orders – order_returns | 1 : 0..1 | return must have an order (total); order may have no return (partial) |

"Total" is enforced by NOT NULL foreign keys. "Partial" on the parent side is not enforced by the database.

## 5. Data decisions to mention in the viva
- Dropped nothing from the data; `Country` is a constant column kept with a DEFAULT.
- 11 order lines (Burlington, Vermont) have no postal code: stored as NULL, not guessed.
- Postal codes are stored as 5-character text, with the leading zero restored (e.g. 06830).
- Returns file had 800 rows but only 296 distinct orders: duplicates removed.
- 32 Product IDs had two names: most frequent name kept.

## 6. How to run (MySQL Workbench)
1. Open Workbench and connect to `localhost`.
2. **File → Open SQL Script** → `sql/schema.sql` → click the lightning bolt.
3. Repeat with `sql/data.sql` (takes a few seconds).
4. Repeat with `sql/queries.sql`. Each query result appears in its own tab.
5. Check counts: orders 5,009; order_items 9,994; customers 793; products 1,862.

Needs MySQL 8.0.16 or later so that CHECK constraints are enforced.
