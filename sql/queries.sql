-- =====================================================================
-- queries.sql : 9 queries for the Retail Sales database
-- Run after schema.sql and data.sql.   USE retail_sales;
-- =====================================================================
USE retail_sales;

-- Q1. Total sales and profit by region (JOIN + GROUP BY)
SELECT r.region_name AS region,
       ROUND(SUM(oi.sales), 2)  AS total_sales,
       ROUND(SUM(oi.profit), 2) AS total_profit
FROM order_items oi
JOIN orders o     ON oi.order_id = o.order_id
JOIN locations l  ON o.location_id = l.location_id
JOIN states s     ON l.state_name = s.state_name
JOIN regions r    ON s.region_name = r.region_name
GROUP BY r.region_name
ORDER BY total_sales DESC;

-- Q2. Top 10 customers by total sales (JOIN + GROUP BY + LIMIT)
SELECT c.customer_id, c.customer_name, c.segment,
       ROUND(SUM(oi.sales), 2) AS total_sales
FROM customers c
JOIN orders o       ON c.customer_id = o.customer_id
JOIN order_items oi ON o.order_id = oi.order_id
GROUP BY c.customer_id, c.customer_name, c.segment
ORDER BY total_sales DESC
LIMIT 10;

-- Q3. Sales and profit by category and sub-category (multi-table JOIN)
SELECT sc.category_name AS category, sc.sub_category_name AS sub_category,
       ROUND(SUM(oi.sales), 2)  AS total_sales,
       ROUND(SUM(oi.profit), 2) AS total_profit
FROM order_items oi
JOIN products p        ON oi.product_id = p.product_id
JOIN sub_categories sc ON p.sub_category_id = sc.sub_category_id
GROUP BY sc.category_name, sc.sub_category_name
ORDER BY total_profit DESC;

-- Q4. Yearly orders, sales and profit (aggregation with COUNT DISTINCT)
SELECT YEAR(o.order_date) AS order_year,
       COUNT(DISTINCT o.order_id) AS orders,
       ROUND(SUM(oi.sales), 2)    AS total_sales,
       ROUND(SUM(oi.profit), 2)   AS total_profit
FROM orders o
JOIN order_items oi ON o.order_id = oi.order_id
GROUP BY YEAR(o.order_date)
ORDER BY order_year;

-- Q5. Largest orders that are bigger than the average order (SUBQUERY)
SELECT o.order_id, c.customer_name, ROUND(SUM(oi.sales), 2) AS order_total
FROM orders o
JOIN customers c    ON o.customer_id = c.customer_id
JOIN order_items oi ON o.order_id = oi.order_id
GROUP BY o.order_id, c.customer_name
HAVING SUM(oi.sales) > (
    SELECT AVG(order_total)
    FROM (SELECT SUM(sales) AS order_total FROM order_items GROUP BY order_id) AS totals
)
ORDER BY order_total DESC
LIMIT 5;

-- Q6. Sub-categories that lose money overall (GROUP BY + HAVING)
SELECT sc.sub_category_name AS sub_category,
       ROUND(SUM(oi.sales), 2)  AS total_sales,
       ROUND(SUM(oi.profit), 2) AS total_profit
FROM order_items oi
JOIN products p        ON oi.product_id = p.product_id
JOIN sub_categories sc ON p.sub_category_id = sc.sub_category_id
GROUP BY sc.sub_category_name
HAVING SUM(oi.profit) < 0
ORDER BY total_profit;

-- Q7. Average profit by discount band (CASE expression)
SELECT CASE WHEN discount = 0    THEN '1. No discount'
            WHEN discount <= 0.2 THEN '2. Up to 20%'
            WHEN discount <= 0.4 THEN '3. 21% to 40%'
            ELSE                      '4. Above 40%' END AS discount_band,
       COUNT(*)                  AS order_lines,
       ROUND(AVG(profit), 2)     AS avg_profit,
       ROUND(SUM(profit), 2)     AS total_profit
FROM order_items
GROUP BY discount_band
ORDER BY discount_band;

-- Q8. Return rate by category (LEFT JOIN)
SELECT sc.category_name AS category,
       COUNT(DISTINCT o.order_id)  AS orders,
       COUNT(DISTINCT r.order_id)  AS returned_orders,
       ROUND(100 * COUNT(DISTINCT r.order_id) / COUNT(DISTINCT o.order_id), 2) AS return_rate_pct
FROM orders o
JOIN order_items oi        ON o.order_id = oi.order_id
JOIN products p            ON oi.product_id = p.product_id
JOIN sub_categories sc     ON p.sub_category_id = sc.sub_category_id
LEFT JOIN order_returns r  ON o.order_id = r.order_id
GROUP BY sc.category_name
ORDER BY return_rate_pct DESC;

-- Q9. Top 5 states by profit, with the regional manager (JOIN + ORDER BY + LIMIT)
SELECT s.state_name AS state, r.manager_name AS regional_manager,
       ROUND(SUM(oi.sales), 2)  AS total_sales,
       ROUND(SUM(oi.profit), 2) AS total_profit
FROM order_items oi
JOIN orders o     ON oi.order_id = o.order_id
JOIN locations l  ON o.location_id = l.location_id
JOIN states s     ON l.state_name = s.state_name
JOIN regions r    ON s.region_name = r.region_name
GROUP BY s.state_name, r.manager_name
ORDER BY total_profit DESC
LIMIT 5;
