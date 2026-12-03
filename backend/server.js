
// Import required packages
const express = require('express');
const mysql = require('mysql2/promise');
const path = require('path');

require('dotenv').config({
    path: path.join(__dirname, '.env')
});


// Create Express application
const app = express();

app.use(express.json());

app.use(express.static(path.join(__dirname, '../frontend')));


// Connect to MySQL
const db = mysql.createPool({
    host: process.env.DB_HOST,
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    database: process.env.DB_NAME,
    waitForConnections: true,
    connectionLimit: 10
});

const PORT = process.env.PORT || 3000;


// Check database connection
app.get('/api/health', async (req, res) => {

    try {

        const [rows] = await db.query(
            'SELECT DATABASE() AS databaseName'
        );

        res.json({
            status: 'Connected',
            database: rows[0].databaseName
        });

    } catch (error) {

        res.status(500).json({
            status: 'Database connection failed',
            error: error.message
        });

    }

});


// Get dashboard summary
app.get('/api/dashboard/summary', async (req, res) => {

    try {

        const [rows] = await db.query(`
            SELECT
                COUNT(DISTINCT order_id) AS totalOrders,
                COUNT(DISTINCT customer_id) AS totalCustomers,
                ROUND(SUM(sales), 2) AS totalSales,
                ROUND(SUM(profit), 2) AS totalProfit
            FROM v_sales_flat
        `);

        res.json(rows[0]);

    } catch (error) {

        res.status(500).json({ error: error.message });

    }

});


// Get sales by category
app.get('/api/sales/by-category', async (req, res) => {

    try {

        const [rows] = await db.query(`
            SELECT
                category,
                ROUND(SUM(sales), 2) AS totalSales,
                ROUND(SUM(profit), 2) AS totalProfit
            FROM v_sales_flat
            GROUP BY category
            ORDER BY totalSales DESC
        `);

        res.json(rows);

    } catch (error) {

        res.status(500).json({ error: error.message });

    }

});


// Get sales by region
app.get('/api/sales/by-region', async (req, res) => {

    try {

        const [rows] = await db.query(`
            SELECT
                region,
                ROUND(SUM(sales), 2) AS totalSales
            FROM v_sales_flat
            GROUP BY region
            ORDER BY totalSales DESC
        `);

        res.json(rows);

    } catch (error) {

        res.status(500).json({ error: error.message });

    }

});


// Get yearly sales
app.get('/api/sales/yearly', async (req, res) => {

    try {

        const [rows] = await db.query(`
            SELECT
                YEAR(order_date) AS year,
                ROUND(SUM(sales), 2) AS totalSales
            FROM v_sales_flat
            GROUP BY YEAR(order_date)
            ORDER BY year
        `);

        res.json(rows);

    } catch (error) {

        res.status(500).json({ error: error.message });

    }

});


// Filter dashboard data
app.get('/api/dashboard/filtered', async (req, res) => {

    try {

        let year = req.query.year || 'All';
        let category = req.query.category || 'All';
        let region = req.query.region || 'All';

        const validYears = ['All', '2015', '2016', '2017', '2018'];

        const validCategories = [
            'All',
            'Furniture',
            'Office Supplies',
            'Technology'
        ];

        const validRegions = [
            'All',
            'West',
            'East',
            'Central',
            'South'
        ];

        if (
            !validYears.includes(year) ||
            !validCategories.includes(category) ||
            !validRegions.includes(region)
        ) {

            return res.status(400).json({
                error: 'Invalid filter selection'
            });

        }


        const conditions = [];
        const values = [];


        if (year !== 'All') {
            conditions.push('YEAR(order_date) = ?');
            values.push(Number(year));
        }

        if (category !== 'All') {
            conditions.push('category = ?');
            values.push(category);
        }

        if (region !== 'All') {
            conditions.push('region = ?');
            values.push(region);
        }


        let where = '';

        if (conditions.length > 0) {
            where = 'WHERE ' + conditions.join(' AND ');
        }


        // Summary
        const [summary] = await db.query(`
            SELECT
                COUNT(DISTINCT order_id) AS totalOrders,
                COUNT(DISTINCT customer_id) AS totalCustomers,
                ROUND(COALESCE(SUM(sales), 0), 2) AS totalSales,
                ROUND(COALESCE(SUM(profit), 0), 2) AS totalProfit
            FROM v_sales_flat
            ${where}
        `, values);


        // Category sales
        const [categories] = await db.query(`
            SELECT
                category,
                ROUND(SUM(sales), 2) AS totalSales
            FROM v_sales_flat
            ${where}
            GROUP BY category
            ORDER BY totalSales DESC
        `, values);


        // Region sales
        const [regions] = await db.query(`
            SELECT
                region,
                ROUND(SUM(sales), 2) AS totalSales
            FROM v_sales_flat
            ${where}
            GROUP BY region
            ORDER BY totalSales DESC
        `, values);


        // Yearly sales
        const [years] = await db.query(`
            SELECT
                YEAR(order_date) AS year,
                ROUND(SUM(sales), 2) AS totalSales
            FROM v_sales_flat
            ${where}
            GROUP BY YEAR(order_date)
            ORDER BY year
        `, values);


        // Profit by category
        const [profits] = await db.query(`
            SELECT
                category,
                ROUND(SUM(profit), 2) AS totalProfit
            FROM v_sales_flat
            ${where}
            GROUP BY category
            ORDER BY totalProfit DESC
        `, values);


        // Return rate by category
        const [returns] = await db.query(`
            SELECT
                category,
                ROUND(
                    100 * COUNT(DISTINCT
                        CASE
                            WHEN returned = 'Yes' THEN order_id
                        END
                    ) / NULLIF(COUNT(DISTINCT order_id), 0),
                    2
                ) AS returnRate
            FROM v_sales_flat
            ${where}
            GROUP BY category
            ORDER BY returnRate DESC
        `, values);


        res.json({
            summary: summary[0],
            categories: categories,
            regions: regions,
            years: years,
            profits: profits,
            returns: returns
        });

    } catch (error) {

        console.log(error);

        res.status(500).json({
            error: 'Unable to load filtered dashboard data'
        });

    }

});


// Search and filter order records
app.get('/api/orders', async (req, res) => {

    try {

        let year = req.query.year || 'All';
        let category = req.query.category || 'All';
        let region = req.query.region || 'All';

        let search = typeof req.query.search === 'string'
            ? req.query.search.trim().slice(0, 100)
            : '';


        const validYears = ['All', '2015', '2016', '2017', '2018'];

        const validCategories = [
            'All',
            'Furniture',
            'Office Supplies',
            'Technology'
        ];

        const validRegions = [
            'All',
            'West',
            'East',
            'Central',
            'South'
        ];


        if (
            !validYears.includes(year) ||
            !validCategories.includes(category) ||
            !validRegions.includes(region)
        ) {

            return res.status(400).json({
                error: 'Invalid filter selection'
            });

        }


        const conditions = [];
        const values = [];


        if (year !== 'All') {
            conditions.push('YEAR(order_date) = ?');
            values.push(Number(year));
        }

        if (category !== 'All') {
            conditions.push('category = ?');
            values.push(category);
        }

        if (region !== 'All') {
            conditions.push('region = ?');
            values.push(region);
        }


        // Search order, customer, product or category
        if (search !== '') {

            conditions.push(`(
                order_id LIKE ?
                OR customer_name LIKE ?
                OR product_name LIKE ?
                OR category LIKE ?
            )`);

            let searchValue = '%' + search + '%';

            values.push(
                searchValue,
                searchValue,
                searchValue,
                searchValue
            );

        }


        let where = '';

        if (conditions.length > 0) {
            where = 'WHERE ' + conditions.join(' AND ');
        }


        // Get matching order records
        const [orders] = await db.query(`
            SELECT
                order_id AS orderId,
                customer_name AS customerName,
                DATE_FORMAT(order_date, '%Y-%m-%d') AS orderDate,
                category,
                product_name AS productName,
                quantity,
                ROUND(sales, 2) AS sales,
                ROUND(profit, 2) AS profit
            FROM v_sales_flat
            ${where}
            ORDER BY order_date DESC, row_id DESC
            LIMIT 100
        `, values);


        res.json({
            orders: orders,
            count: orders.length,
            maximumRows: 100
        });

    } catch (error) {

        console.log(error);

        res.status(500).json({
            error: 'Unable to load order records'
        });

    }

});


// Start the server
app.listen(PORT, async () => {

    console.log('Server running at http://localhost:' + PORT);

    try {

        const connection = await db.getConnection();

        console.log('MySQL database connected successfully!');

        connection.release();

    } catch (error) {

        console.log('MySQL connection error:', error.message);

    }

});
