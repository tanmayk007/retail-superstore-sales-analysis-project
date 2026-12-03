# Retail Superstore Sales Analysis Project

An integrated semester project combining **Database Management Systems (DBMS)**, **Exploratory Data Analysis and Data Visualization (EDA/EDADV)**, and **Full Stack Development I (FSD I)**. The project uses the fictional Tableau Sample Superstore retail dataset to study sales, profit, customers, products, regions, and returned orders.

## Project Links

- **GitHub repository:** https://github.com/tanmayk007/retail-superstore-sales-analysis-project
- **Live website (GitHub Pages):** https://tanmayk007.github.io/retail-superstore-sales-analysis-project/

## Team Details

| Team member | Roll number | Programme | Batch |
|---|---|---|---|
| Tanmay Khandelwal | SCFU125079 | CSE | B-1 |
| Vedant Waychal | SCFU125081 | CSE | B-1 |

### Individual Contributions

**Tanmay Khandelwal**
- Designed and developed the website interface using HTML and CSS.
- Developed the Home, Database, and Analysis pages.
- Implemented JavaScript functionality including dashboard filters, order search, CSV export, and dark mode.
- Connected the local website to sales data and developed interactive charts.
- Worked on presenting the database, ER diagram, and SQL query outputs on the website.
- Set up the GitHub repository and worked on website deployment.

**Vedant Waychal**
- Collected, organized, and prepared the retail sales dataset.
- Performed data cleaning, validation, and exploratory data analysis.
- Created statistical summaries, visualizations, and written insights.
- Prepared and tested SQL queries and checked their outputs.
- Contributed to project documentation, website testing, and screenshots.

## Problem Statement

Retail businesses generate many order records across customers, products, categories, dates, and regions. It can be difficult to identify revenue patterns, profitable product categories, regional performance, and the effect of returned orders from unorganized records. This project stores the retail sales data in a relational database, analyses the dataset, and presents the results through a website with charts and interactive data features.

## Project Objectives

- Organize the retail sales data using a relational database.
- Design and present the database schema, relationships, keys, and SQL queries.
- Clean and explore the sales data to identify trends and patterns.
- Visualize sales, profit, regional performance, and return-related metrics.
- Build a website that presents the DBMS and EDA work in an accessible form.

## Dataset Description

The project uses the **Tableau Sample Superstore** dataset, a fictional sample retail dataset. A copy of the CSV data was obtained from the [sample-superstore GitHub repository](https://github.com/leonism/sample-superstore). The dataset represents retail orders in the United States. Monetary values are displayed in **USD**; no currency conversion is performed by this project.

| Source file | Rows | Columns | Description |
|---|---:|---:|---|
| `orders.csv` | 9,994 | 21 | Order-line details including order date, customer, product, sales, quantity, discount, and profit |
| `returns.csv` | 800 | 2 | Return records associated with order IDs |
| `people.csv` | 4 | 2 | Regional people/manager lookup data |

The orders dataset covers **3 January 2015 to 30 December 2018**. The 9,994 rows represent order lines, not distinct orders. The project counts distinct orders using `COUNT(DISTINCT order_id)`, giving **5,009 distinct orders** and **793 distinct customers**.

### Overall Dataset Figures

| Metric | Value |
|---|---:|
| Order-line records | 9,994 |
| Distinct orders | 5,009 |
| Distinct customers | 793 |
| Total sales | $2,297,200.86 |
| Total profit | $286,397.02 |

## Technologies Used

- **Frontend:** HTML5, CSS3, JavaScript
- **Charts:** Chart.js
- **Backend for local development:** Node.js and Express
- **Database:** MySQL 8.0
- **Data analysis:** Python and Jupyter Notebook / Google Colab
- **Version control and deployment:** Git, GitHub, and GitHub Pages

## Website Pages

The website has three main pages. The GitHub Pages version is published from the `docs/` folder.

### 1. Home — Dashboard

The Home page introduces the project and displays the retail sales dashboard, key business indicators, filters, business highlights, order details, and team contributions. Dashboard features include year/category/region filtering, order search, CSV export, and dark/light mode.

### 2. Database

The Database page presents the ER diagram, relational schema, primary keys, foreign keys, sample data, and SQL queries with their outputs.

The relational design contains these nine tables:

1. `regions`
2. `states`
3. `locations`
4. `customers`
5. `sub_categories`
6. `products`
7. `orders`
8. `order_items`
9. `order_returns`

The project also uses the `v_sales_flat` view for joined sales analysis and dashboard queries.

### 3. Analysis

The Analysis page describes the dataset and presents visualizations and written observations about sales and business performance. The analysis includes yearly sales, sales by category, sales by region, profit by category, and return rate by category, along with key findings.

## Screenshots

Add the final screenshots of your **live GitHub Pages website** to `docs/screenshots/` using these exact filenames. The images will then appear below in this README.

### Home Page

![Home page screenshot](docs/screenshots/home.png)

### Database Page

![Database page screenshot](docs/screenshots/database.png)

### Analysis Page

![Analysis page screenshot](docs/screenshots/analysis.png)

## Repository Structure

```text
retail-superstore-sales-analysis-project/
├── backend/
│   ├── package.json
│   ├── server.js
│   └── .env                 # Local database credentials; do not commit
├── data/                    # Source dataset files
├── docs/                    # GitHub Pages website
│   ├── index.html           # Home / dashboard
│   ├── database.html        # Database page
│   ├── analysis.html        # Analysis page
│   ├── css/style.css
│   ├── js/site.js
│   ├── js/analysis.js
│   ├── data/                # Static CSV data used by GitHub Pages
│   ├── screenshots/         # README screenshots
│   └── er_diagram.png
├── frontend/                # Original locally served frontend
├── notebooks/               # EDA notebook
├── scripts/                 # Project helper scripts
├── sql/
│   ├── schema.sql
│   ├── data.sql
│   ├── queries.sql
│   └── query_outputs.txt
├── .gitignore
└── README.md
```

## Running the Project Locally

### Prerequisites

- Node.js and npm
- MySQL Server 8.0
- Git (optional, for version control)

### 1. Set up the database

Create/load the database using the SQL files in this order:

1. Run `sql/schema.sql` to create the database, tables, relationships, and view.
2. Run `sql/data.sql` to import the data.
3. Run `sql/queries.sql` to execute the project queries.

### 2. Configure the backend

Create or update `backend/.env` with your own local MySQL credentials:

```env
DB_HOST=localhost
DB_USER=root
DB_PASSWORD=YOUR_MYSQL_PASSWORD
DB_NAME=retail_sales
PORT=3000
```

Do not upload the real `.env` file or expose your database password. The `.gitignore` file should keep environment files out of Git.

### 3. Install dependencies and start the backend

Open a terminal in the `backend/` folder and run:

```bash
npm install
npm start
```

On Windows PowerShell, use `npm.cmd install` and `npm.cmd start` if the `npm` command is blocked by the execution policy.

Open the local website at:

```text
http://localhost:3000/
```

The local Express application connects to MySQL. The GitHub Pages deployment is a static website and reads the CSV files in `docs/data/`; it does not run the local Express server or connect to the local MySQL database.

## GitHub Pages Deployment

The live site is published from the `main` branch and the `/docs` folder.

To update the published website after editing files:

```bash
git add .
git commit -m "Describe the website update"
git push origin main
```

GitHub Pages automatically rebuilds the site after the push. Check the repository's **Settings → Pages** and **Actions** tabs for the deployment status.

## Notes

- The Sample Superstore data is fictional sample data, not actual company transaction data.
- Monetary figures are shown in USD as provided by the source dataset.
- The dashboard's order table displays up to 100 matching rows at a time where that limit applies.
- The GitHub Pages website requires an internet connection to load the Chart.js library from its CDN.

## Acknowledgement

The project uses the Tableau Sample Superstore dataset for academic learning and demonstration. The dataset copy used in this project was sourced from the [sample-superstore repository](https://github.com/leonism/sample-superstore).
