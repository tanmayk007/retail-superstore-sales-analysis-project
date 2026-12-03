
// =============================================
// RETAIL SUPERSTORE SALES ANALYSIS
// Express Server + MySQL + Website Hosting
// =============================================


// Import packages
const express = require('express');
const mysql = require('mysql2/promise');
const path = require('path');
require('dotenv').config({
    path: path.join(__dirname, '.env')
});


// Create Express application
const app = express();

app.use(express.json());


// Folder paths
const FRONTEND_DIR = path.join(__dirname, '../frontend');
const DOCS_DIR = path.join(__dirname, '../docs');


// Serve original frontend separately
app.use('/frontend', express.static(FRONTEND_DIR));


// Serve the new Home, Database and Analysis pages
app.use(express.static(DOCS_DIR));


// =============================================
// MYSQL DATABASE CONNECTION
// =============================================

const db = mysql.createPool({

    host: process.env.DB_HOST,
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    database: process.env.DB_NAME,

    waitForConnections: true,
    connectionLimit: 10,
    queueLimit: 0

});


const PORT = process.env.PORT || 3000;


// Allowed filter values
const VALID_YEARS = [
    'All',
    '2015',
    '2016',
    '2017',
    '2018'
];

const VALID_CATEGORIES = [
    'All',
    'Furniture',
    'Office Supplies',
    'Technology'
];

const VALID_REGIONS = [
    'All',
    'West',
    'East',
    'Central',
    'South'
];


// =============================================
// FILTER HELPER FUNCTION
// =============================================

function buildFilters(query) {

    const year = query.year || 'All';
    const category = query.category || 'All';
    const region = query.region || 'All';

    // Validate filter values
    if (
        !VALID_YEARS.includes(year) ||
        !VALID_CATEGORIES.includes(category) ||
        !VALID_REGIONS.includes(region)
    ) {

        return {
            valid: false,
            error: 'Invalid filter selection'
        };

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


    const where = conditions.length
        ? 'WHERE ' + conditions.join(' AND ')
        : '';


    return {
        valid: true,
        where,
        values
    };

}


// =============================================
// DATABASE HEALTH CHECK
// =============================================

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

        console.error('Database health error:', error.message);

        res.status(500).json({

            status: 'Database connection failed',
            error: error.message

        });

    }

});


// =============================================
// DASHBOARD SUMMARY
// =============================================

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

        console.error('Summary error:', error.message);

        res.status(500).json({
            error: 'Unable to load dashboard summary'
        });

    }

});


// =============================================
// SALES BY CATEGORY
// =============================================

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

        console.error('Category error:', error.message);

        res.status(500).json({
            error: 'Unable to load category sales'
        });

    }

});


// =============================================
// SALES BY REGION
// =============================================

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

        console.error('Region error:', error.message);

        res.status(500).json({
            error: 'Unable to load regional sales'
        });

    }

});


// =============================================
// YEARLY SALES
// =============================================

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

        console.error('Yearly sales error:', error.message);

        res.status(500).json({
            error: 'Unable to load yearly sales'
        });

    }

});


// =============================================
// FILTERED DASHBOARD DATA
// =============================================

app.get('/api/dashboard/filtered', async (req, res) => {

    try {

        const filter = buildFilters(req.query);


        if (!filter.valid) {

            return res.status(400).json({
                error: filter.error
            });

        }


        const where = filter.where;
        const values = filter.values;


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


        // Sales by category
        const [categories] = await db.query(`

            SELECT

                category,

                ROUND(SUM(sales), 2) AS totalSales

            FROM v_sales_flat

            ${where}

            GROUP BY category

            ORDER BY totalSales DESC

        `, values);


        // Sales by region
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

                            WHEN returned = 'Yes'
                            THEN order_id

                        END

                    ) / NULLIF(COUNT(DISTINCT order_id), 0),

                    2

                ) AS returnRate

            FROM v_sales_flat

            ${where}

            GROUP BY category

            ORDER BY returnRate DESC

        `, values);


        // Send all dashboard data
        res.json({

            summary: summary[0],

            categories: categories,

            regions: regions,

            years: years,

            profits: profits,

            returns: returns

        });

    } catch (error) {

        console.error('Filtered dashboard error:', error);

        res.status(500).json({

            error: 'Unable to load filtered dashboard data'

        });

    }

});


// =============================================
// ORDER SEARCH AND FILTER
// =============================================

app.get('/api/orders', async (req, res) => {

    try {

        const filter = buildFilters(req.query);


        if (!filter.valid) {

            return res.status(400).json({
                error: filter.error
            });

        }


        const conditions = [];
        const values = [];


        // Add year, category and region filters
        if (filter.where) {

            conditions.push(
                filter.where.replace(/^WHERE\s+/i, '')
            );

            values.push(...filter.values);

        }


        // Search input
        const search = typeof req.query.search === 'string'

            ? req.query.search.trim().slice(0, 100)

            : '';


        // Search order ID, customer, product or category
        if (search !== '') {

            conditions.push(`

                (

                    order_id LIKE ?

                    OR customer_name LIKE ?

                    OR product_name LIKE ?

                    OR category LIKE ?

                )

            `);


            const searchValue = '%' + search + '%';


            values.push(
                searchValue,
                searchValue,
                searchValue,
                searchValue
            );

        }


        const where = conditions.length

            ? 'WHERE ' + conditions.join(' AND ')

            : '';


        // Retrieve matching order lines
        const [orders] = await db.query(`

            SELECT

                order_id AS orderId,

                customer_name AS customerName,

                DATE_FORMAT(
                    order_date,
                    '%Y-%m-%d'
                ) AS orderDate,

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

        console.error('Order search error:', error);

        res.status(500).json({

            error: 'Unable to load order records'

        });

    }

});


// =============================================
// API ERROR HANDLING
// =============================================

app.use('/api', (req, res) => {

    res.status(404).json({

        error: 'API endpoint not found'

    });

});


// =============================================
// START SERVER
// =============================================

app.listen(PORT, async () => {

    console.log(
        'Server running at http://localhost:' + PORT
    );

    console.log(
        'New website: http://localhost:' + PORT + '/'
    );

    console.log(
        'Original frontend: http://localhost:' + PORT + '/frontend/'
    );


    try {

        const connection = await db.getConnection();

        console.log(
            'MySQL database connected successfully!'
        );

        connection.release();

    } catch (error) {

        console.error(
            'MySQL connection error:',
            error.message
        );

    }

});
