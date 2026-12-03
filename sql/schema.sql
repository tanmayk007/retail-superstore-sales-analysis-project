-- =====================================================================
-- schema.sql : Retail Sales Analysis (Superstore)
-- Creates the database, 9 tables (3NF) and one view for EDA.
-- Run first, then data.sql, then queries.sql.
-- =====================================================================
DROP DATABASE IF EXISTS retail_sales;
CREATE DATABASE retail_sales CHARACTER SET utf8mb4;
USE retail_sales;

-- Region -> manager (from people.csv)
CREATE TABLE regions (
    region_name   VARCHAR(20) PRIMARY KEY,
    manager_name  VARCHAR(50) NOT NULL UNIQUE
);

-- State -> region
CREATE TABLE states (
    state_name   VARCHAR(30) PRIMARY KEY,
    region_name  VARCHAR(20) NOT NULL,
    FOREIGN KEY (region_name) REFERENCES regions(region_name)
);

-- Where an order is shipped to
CREATE TABLE locations (
    location_id  INT AUTO_INCREMENT PRIMARY KEY,
    city         VARCHAR(50) NOT NULL,
    state_name   VARCHAR(30) NOT NULL,
    postal_code  CHAR(5) NULL,                       -- 11 rows in the dataset have no postal code
    country      VARCHAR(30) NOT NULL DEFAULT 'United States',
    UNIQUE (city, state_name, postal_code),
    CHECK (postal_code IS NULL OR CHAR_LENGTH(postal_code) = 5),
    FOREIGN KEY (state_name) REFERENCES states(state_name)
);

CREATE TABLE customers (
    customer_id    VARCHAR(10) PRIMARY KEY,
    customer_name  VARCHAR(60) NOT NULL,
    segment        VARCHAR(20) NOT NULL,
    CHECK (segment IN ('Consumer', 'Corporate', 'Home Office'))
);

-- Sub-category -> category
CREATE TABLE sub_categories (
    sub_category_id    INT AUTO_INCREMENT PRIMARY KEY,
    sub_category_name  VARCHAR(30) NOT NULL UNIQUE,
    category_name      VARCHAR(30) NOT NULL,
    CHECK (category_name IN ('Furniture', 'Office Supplies', 'Technology'))
);

CREATE TABLE products (
    product_id       VARCHAR(20) PRIMARY KEY,
    product_name     VARCHAR(255) NOT NULL,
    sub_category_id  INT NOT NULL,
    FOREIGN KEY (sub_category_id) REFERENCES sub_categories(sub_category_id)
);

CREATE TABLE orders (
    order_id     VARCHAR(20) PRIMARY KEY,
    order_date   DATE NOT NULL,
    ship_date    DATE NOT NULL,
    ship_mode    VARCHAR(20) NOT NULL,
    customer_id  VARCHAR(10) NOT NULL,
    location_id  INT NOT NULL,
    CHECK (ship_date >= order_date),
    CHECK (ship_mode IN ('Standard Class', 'Second Class', 'First Class', 'Same Day')),
    FOREIGN KEY (customer_id) REFERENCES customers(customer_id),
    FOREIGN KEY (location_id) REFERENCES locations(location_id)
);

-- One row per product line inside an order (original Row ID is the key)
CREATE TABLE order_items (
    order_item_id  INT PRIMARY KEY,
    order_id       VARCHAR(20) NOT NULL,
    product_id     VARCHAR(20) NOT NULL,
    quantity       INT NOT NULL,
    sales          DECIMAL(12,4) NOT NULL,
    discount       DECIMAL(4,2) NOT NULL DEFAULT 0.00,
    profit         DECIMAL(12,4) NOT NULL,
    CHECK (quantity > 0),
    CHECK (sales >= 0),
    CHECK (discount BETWEEN 0 AND 1),
    FOREIGN KEY (order_id) REFERENCES orders(order_id),
    FOREIGN KEY (product_id) REFERENCES products(product_id)
);

-- Orders that were returned (from returns.csv, duplicates removed)
CREATE TABLE order_returns (
    order_id  VARCHAR(20) PRIMARY KEY,
    returned  CHAR(3) NOT NULL DEFAULT 'Yes',
    CHECK (returned = 'Yes'),
    FOREIGN KEY (order_id) REFERENCES orders(order_id)
);

-- Flat view: joins everything back into one table (one row per order line).
-- This is the dataset we export from MySQL for the EDA notebook.
CREATE VIEW v_sales_flat AS
SELECT oi.order_item_id AS row_id,
       o.order_id, o.order_date, o.ship_date, o.ship_mode,
       c.customer_id, c.customer_name, c.segment,
       l.country, l.city, s.state_name AS state, l.postal_code, s.region_name AS region,
       p.product_id, sc.category_name AS category, sc.sub_category_name AS sub_category, p.product_name,
       oi.sales, oi.quantity, oi.discount, oi.profit,
       CASE WHEN r.order_id IS NULL THEN 'No' ELSE 'Yes' END AS returned
FROM order_items oi
JOIN orders o          ON oi.order_id = o.order_id
JOIN customers c       ON o.customer_id = c.customer_id
JOIN locations l       ON o.location_id = l.location_id
JOIN states s          ON l.state_name = s.state_name
JOIN products p        ON oi.product_id = p.product_id
JOIN sub_categories sc ON p.sub_category_id = sc.sub_category_id
LEFT JOIN order_returns r ON o.order_id = r.order_id;
