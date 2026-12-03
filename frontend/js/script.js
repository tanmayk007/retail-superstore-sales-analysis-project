
// Store all charts
let charts = [];

// Store order records shown in the table
let orderRows = [];


// Display current time and date
function showClock() {

    let now = new Date();

    document.getElementById('currentTime').innerText =
        now.toLocaleTimeString();

    document.getElementById('currentDate').innerText =
        now.toLocaleDateString('en-IN', {
            day: '2-digit',
            month: 'short',
            year: 'numeric'
        });

}

showClock();
setInterval(showClock, 1000);


// Dark mode and light mode
let themeButton = document.getElementById('themeButton');

themeButton.addEventListener('click', function() {

    document.body.classList.toggle('dark-mode');

    let darkMode = document.body.classList.contains('dark-mode');

    if (darkMode) {
        themeButton.innerText = '☀ Light Mode';
        Chart.defaults.color = '#f1f5f9';
    } else {
        themeButton.innerText = '🌙 Dark Mode';
        Chart.defaults.color = '#475569';
    }

    charts.forEach(function(chart) {
        chart.update();
    });

});


// Format money
function formatMoney(value) {

    return '$' + Number(value).toLocaleString('en-US', {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2
    });

}


// Find highest sales value
function findHighest(data, property) {

    if (data.length === 0) {
        return null;
    }

    let highest = data[0];

    for (let item of data) {

        if (Number(item[property]) > Number(highest[property])) {
            highest = item;
        }

    }

    return highest;

}


// Load dashboard data
async function loadDashboard() {

    try {

        // Get filter values
        let year = document.getElementById('yearFilter').value;
        let category = document.getElementById('categoryFilter').value;
        let region = document.getElementById('regionFilter').value;


        // Send filters to backend
        let url = '/api/dashboard/filtered?' +
            'year=' + encodeURIComponent(year) +
            '&category=' + encodeURIComponent(category) +
            '&region=' + encodeURIComponent(region);

        let response = await fetch(url);

        if (!response.ok) {
            throw new Error('Unable to load dashboard data');
        }

        let result = await response.json();


        // Update summary cards
        document.getElementById('totalSales').innerText =
            formatMoney(result.summary.totalSales);

        document.getElementById('totalProfit').innerText =
            formatMoney(result.summary.totalProfit);

        document.getElementById('totalOrders').innerText =
            Number(result.summary.totalOrders).toLocaleString();

        document.getElementById('totalCustomers').innerText =
            Number(result.summary.totalCustomers).toLocaleString();


        // Update business highlights
        let bestCategory = findHighest(result.categories, 'totalSales');
        let bestRegion = findHighest(result.regions, 'totalSales');
        let bestYear = findHighest(result.years, 'totalSales');

        document.getElementById('topCategory').innerText =
            bestCategory ? bestCategory.category : 'No data';

        document.getElementById('topRegion').innerText =
            bestRegion ? bestRegion.region : 'No data';

        document.getElementById('bestYear').innerText =
            bestYear ? bestYear.year : 'No data';


        // Remove old charts
        charts.forEach(function(chart) {
            chart.destroy();
        });

        charts = [];


        // Chart 1: Sales by Category
        let categoryChart = new Chart(
            document.getElementById('categoryChart'),
            {
                type: 'bar',

                data: {
                    labels: result.categories.map(item => item.category),

                    datasets: [{
                        label: 'Sales (USD)',
                        data: result.categories.map(item =>
                            Number(item.totalSales)
                        ),
                        backgroundColor: '#60a5fa'
                    }]
                },

                options: {
                    responsive: true,
                    maintainAspectRatio: false
                }
            }
        );

        charts.push(categoryChart);


        // Chart 2: Sales by Region
        let regionChart = new Chart(
            document.getElementById('regionChart'),
            {
                type: 'bar',

                data: {
                    labels: result.regions.map(item => item.region),

                    datasets: [{
                        label: 'Sales (USD)',
                        data: result.regions.map(item =>
                            Number(item.totalSales)
                        ),
                        backgroundColor: '#34d399'
                    }]
                },

                options: {
                    responsive: true,
                    maintainAspectRatio: false
                }
            }
        );

        charts.push(regionChart);


        // Chart 3: Yearly Sales
        let yearlyChart = new Chart(
            document.getElementById('yearlyChart'),
            {
                type: 'line',

                data: {
                    labels: result.years.map(item => item.year),

                    datasets: [{
                        label: 'Sales (USD)',
                        data: result.years.map(item =>
                            Number(item.totalSales)
                        ),
                        borderColor: '#8b5cf6',
                        backgroundColor: '#8b5cf6',
                        tension: 0.3
                    }]
                },

                options: {
                    responsive: true,
                    maintainAspectRatio: false
                }
            }
        );

        charts.push(yearlyChart);


        // Chart 4: Profit by Category
        let profitChart = new Chart(
            document.getElementById('profitChart'),
            {
                type: 'bar',

                data: {
                    labels: result.profits.map(item => item.category),

                    datasets: [{
                        label: 'Profit (USD)',
                        data: result.profits.map(item =>
                            Number(item.totalProfit)
                        ),
                        backgroundColor: '#10b981'
                    }]
                },

                options: {
                    responsive: true,
                    maintainAspectRatio: false
                }
            }
        );

        charts.push(profitChart);


        // Chart 5: Return Rate by Category
        let returnChart = new Chart(
            document.getElementById('returnChart'),
            {
                type: 'bar',

                data: {
                    labels: result.returns.map(item => item.category),

                    datasets: [{
                        label: 'Return Rate (%)',
                        data: result.returns.map(item =>
                            Number(item.returnRate)
                        ),
                        backgroundColor: '#f59e0b'
                    }]
                },

                options: {
                    responsive: true,
                    maintainAspectRatio: false
                }
            }
        );

        charts.push(returnChart);


        document.getElementById('connectionStatus').innerText =
            'Database Connected';


        // Load matching order records too
        await loadOrders();

    }

    catch (error) {

        document.getElementById('connectionStatus').innerText =
            'Database Error';

        console.log(error);

    }

}


// Load order records
async function loadOrders() {

    let year = document.getElementById('yearFilter').value;
    let category = document.getElementById('categoryFilter').value;
    let region = document.getElementById('regionFilter').value;

    let search = document.getElementById('orderSearch').value;


    let url = '/api/orders?' +
        'year=' + encodeURIComponent(year) +
        '&category=' + encodeURIComponent(category) +
        '&region=' + encodeURIComponent(region) +
        '&search=' + encodeURIComponent(search);


    let table = document.getElementById('ordersTable');
    let message = document.getElementById('ordersMessage');

    try {

        message.innerText = 'Loading order records...';

        let response = await fetch(url);

        if (!response.ok) {
            throw new Error('Unable to load order records');
        }

        let result = await response.json();

        orderRows = result.orders;

        table.innerHTML = '';


        // Show message when no records are found
        if (orderRows.length === 0) {

            table.innerHTML = `
                <tr>
                    <td colspan="8">No matching records found.</td>
                </tr>
            `;

            message.innerText = 'No matching orders found.';

            return;

        }


        // Display order records
        orderRows.forEach(function(order) {

            let row = document.createElement('tr');

            row.innerHTML = `
                <td>${escapeHTML(order.orderId)}</td>
                <td>${escapeHTML(order.customerName)}</td>
                <td>${escapeHTML(order.orderDate)}</td>
                <td>${escapeHTML(order.category)}</td>
                <td>${escapeHTML(order.productName)}</td>
                <td>${Number(order.quantity)}</td>
                <td>${formatMoney(order.sales)}</td>
                <td>${formatMoney(order.profit)}</td>
            `;

            table.appendChild(row);

        });


        message.innerText =
            'Showing ' + result.count +
            ' matching order lines. Maximum 100 records are displayed.';

    }

    catch (error) {

        console.log(error);

        table.innerHTML = `
            <tr>
                <td colspan="8">Unable to load orders.</td>
            </tr>
        `;

        message.innerText = 'Please check your database connection.';

    }

}


// Make database text safe for the table
function escapeHTML(value) {

    return String(value ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#039;');

}


// Search button
document.getElementById('searchOrders').addEventListener('click', function() {

    loadOrders();

});


// Search when Enter is pressed
document.getElementById('orderSearch').addEventListener('keydown', function(event) {

    if (event.key === 'Enter') {
        loadOrders();
    }

});


// Download displayed records as CSV
document.getElementById('exportOrders').addEventListener('click', function() {

    if (orderRows.length === 0) {

        alert('There are no order records to download.');

        return;

    }


    let headings = [
        'Order ID',
        'Customer Name',
        'Order Date',
        'Category',
        'Product',
        'Quantity',
        'Sales USD',
        'Profit USD'
    ];


    let csvRows = orderRows.map(function(order) {

        return [
            order.orderId,
            order.customerName,
            order.orderDate,
            order.category,
            order.productName,
            order.quantity,
            order.sales,
            order.profit
        ];

    });


    let csvData = [headings, ...csvRows].map(function(row) {

        return row.map(function(value) {

            return '"' + String(value ?? '').replace(/"/g, '""') + '"';

        }).join(',');

    }).join('\r\n');


    let file = new Blob(
        [csvData],
        { type: 'text/csv;charset=utf-8;' }
    );

    let link = document.createElement('a');

    link.href = URL.createObjectURL(file);
    link.download = 'retail_sales_orders.csv';

    link.click();

    URL.revokeObjectURL(link.href);

});


// Apply filters
document.getElementById('applyFilters').addEventListener('click', function() {

    loadDashboard();

});


// Reset all filters and search
document.getElementById('resetFilters').addEventListener('click', function() {

    document.getElementById('yearFilter').value = 'All';

    document.getElementById('categoryFilter').value = 'All';

    document.getElementById('regionFilter').value = 'All';

    document.getElementById('orderSearch').value = '';

    loadDashboard();

});


// Load dashboard when page opens
loadDashboard();
