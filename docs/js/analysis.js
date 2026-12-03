// Static-data dashboard for GitHub Pages. Does not require Express or MySQL.
(function () {
  'use strict';

  let allOrders = [];
  const returnedOrderIds = new Set();
  const charts = {};
  let matchingOrderRows = [];
  let visibleOrderRows = [];

  const money = value => '$' + Number(value || 0).toLocaleString('en-US', {
    minimumFractionDigits: 2, maximumFractionDigits: 2
  });
  const byId = id => document.getElementById(id);
  const setText = (id, value) => { const el = byId(id); if (el) el.textContent = value; };

  // CSV parser supports quoted commas, escaped quotes and Windows line endings.
  function parseCSV(text) {
    const rows = [];
    let row = [], field = '', quoted = false;
    text = String(text || '').replace(/^\uFEFF/, '');
    for (let i = 0; i < text.length; i++) {
      const ch = text[i];
      if (quoted) {
        if (ch === '"' && text[i + 1] === '"') { field += '"'; i++; }
        else if (ch === '"') quoted = false;
        else field += ch;
      } else if (ch === '"') quoted = true;
      else if (ch === ',') { row.push(field); field = ''; }
      else if (ch === '\n') { row.push(field.replace(/\r$/, '')); rows.push(row); row = []; field = ''; }
      else field += ch;
    }
    if (field.length || row.length) { row.push(field.replace(/\r$/, '')); rows.push(row); }
    const headers = rows.shift() || [];
    return rows.filter(r => r.length === headers.length).map(r => {
      const obj = {};
      headers.forEach((h, i) => { obj[h.trim()] = r[i]; });
      return obj;
    });
  }

  function parseOrderDate(value) {
    const parts = String(value || '').split('/');
    if (parts.length !== 3) return new Date('invalid');
    return new Date(Number(parts[2]), Number(parts[0]) - 1, Number(parts[1]));
  }

  function getFilters() {
    return {
      year: byId('yearFilter') ? byId('yearFilter').value : 'All',
      category: byId('categoryFilter') ? byId('categoryFilter').value : 'All',
      region: byId('regionFilter') ? byId('regionFilter').value : 'All'
    };
  }

  function filteredOrders() {
    const f = getFilters();
    return allOrders.filter(o =>
      (f.year === 'All' || String(o._date.getFullYear()) === f.year) &&
      (f.category === 'All' || o.Category === f.category) &&
      (f.region === 'All' || o.Region === f.region)
    );
  }

  function groupBy(rows, keyFn) {
    const map = new Map();
    rows.forEach(row => {
      const key = keyFn(row);
      if (!map.has(key)) map.set(key, { key, sales: 0, profit: 0, orders: new Set(), customers: new Set() });
      const item = map.get(key);
      item.sales += Number(row.Sales || 0);
      item.profit += Number(row.Profit || 0);
      item.orders.add(row['Order ID']);
      item.customers.add(row['Customer ID']);
    });
    return Array.from(map.values());
  }

  function chartOptions() {
    const textColour = document.body.classList.contains('dark-mode') ? '#e5e7eb' : '#475569';
    return {
      responsive: true,
      maintainAspectRatio: false,
      plugins: { legend: { display: true, labels: { color: textColour } } },
      scales: {
        x: { ticks: { color: textColour }, grid: { color: document.body.classList.contains('dark-mode') ? '#374151' : '#e5e7eb' } },
        y: { beginAtZero: true, ticks: { color: textColour }, grid: { color: document.body.classList.contains('dark-mode') ? '#374151' : '#e5e7eb' } }
      }
    };
  }

  function makeChart(id, type, labels, values, label, colour) {
    const canvas = byId(id);
    if (!canvas || !window.Chart) return;
    if (charts[id]) charts[id].destroy();
    charts[id] = new Chart(canvas, {
      type,
      data: {
        labels,
        datasets: [{
          label,
          data: values,
          backgroundColor: colour,
          borderColor: colour,
          borderWidth: 2,
          tension: 0.28,
          fill: false
        }]
      },
      options: chartOptions()
    });
  }

  window.updateChartsTheme = function () {
    Object.values(charts).forEach(chart => {
      chart.options = chartOptions();
      chart.update();
    });
  };

  function findHighest(rows, field) {
    if (!rows.length) return null;
    return rows.reduce((best, item) => Number(item[field]) > Number(best[field]) ? item : best, rows[0]);
  }

  function updateDashboard() {
    const rows = filteredOrders();
    const orderCount = new Set(rows.map(r => r['Order ID'])).size;
    const customerCount = new Set(rows.map(r => r['Customer ID'])).size;
    const sales = rows.reduce((sum, r) => sum + Number(r.Sales || 0), 0);
    const profit = rows.reduce((sum, r) => sum + Number(r.Profit || 0), 0);

    setText('totalSales', money(sales));
    setText('totalProfit', money(profit));
    setText('totalOrders', orderCount.toLocaleString());
    setText('totalCustomers', customerCount.toLocaleString());

    const categories = groupBy(rows, r => r.Category).sort((a, b) => b.sales - a.sales);
    const regions = groupBy(rows, r => r.Region).sort((a, b) => b.sales - a.sales);
    const years = groupBy(rows, r => r._date.getFullYear()).sort((a, b) => a.key - b.key);
    const profits = groupBy(rows, r => r.Category).sort((a, b) => b.profit - a.profit);
    const returnRows = categories.map(item => {
      const categoryOrders = new Set(rows.filter(r => r.Category === item.key).map(r => r['Order ID']));
      let returned = 0;
      categoryOrders.forEach(orderId => { if (returnedOrderIds.has(orderId)) returned++; });
      return { ...item, returned, rate: categoryOrders.size ? returned / categoryOrders.size * 100 : 0 };
    });

    makeChart('yearlyChart', 'line', years.map(x => String(x.key)), years.map(x => Number(x.sales.toFixed(2))), 'Sales (USD)', '#8b5cf6');
    makeChart('categoryChart', 'bar', categories.map(x => x.key), categories.map(x => Number(x.sales.toFixed(2))), 'Sales (USD)', '#60a5fa');
    makeChart('regionChart', 'bar', regions.map(x => x.key), regions.map(x => Number(x.sales.toFixed(2))), 'Sales (USD)', '#34d399');
    makeChart('profitChart', 'bar', profits.map(x => x.key), profits.map(x => Number(x.profit.toFixed(2))), 'Profit (USD)', '#10b981');
    makeChart('returnChart', 'bar', returnRows.map(x => x.key), returnRows.map(x => Number(x.rate.toFixed(2))), 'Return rate (%)', '#f59e0b');

    const topCategory = categories[0];
    const topRegion = regions[0];
    const bestYear = years.reduce((best, item) => !best || item.sales > best.sales ? item : best, null);
    setText('topCategory', topCategory ? topCategory.key : 'No data');
    setText('topRegion', topRegion ? topRegion.key : 'No data');
    setText('bestYear', bestYear ? bestYear.key : 'No data');
    setText('categoryInsight', topCategory ? `Highest sales: ${money(topCategory.sales)}.` : 'No category data.');
    setText('regionInsight', topRegion ? `Highest regional sales: ${money(topRegion.sales)}.` : 'No region data.');
    setText('bestYearInsight', bestYear ? `Highest yearly sales: ${money(bestYear.sales)}.` : 'No yearly data.');

    const topChartCategory = categories[0];
    const topChartRegion = regions[0];
    const bestProfit = findHighest(profits, 'profit');
    const highestReturn = returnRows.reduce((best, item) => !best || item.rate > best.rate ? item : best, null);
    setText('yearlyInsight', bestYear ? `${bestYear.key} has the highest sales among the years shown (${money(bestYear.sales)}).` : 'No yearly records for these filters.');
    setText('categoryChartInsight', topChartCategory ? `${topChartCategory.key} is the highest-sales category (${money(topChartCategory.sales)}).` : 'No category records for these filters.');
    setText('regionChartInsight', topChartRegion ? `${topChartRegion.key} has the highest regional sales (${money(topChartRegion.sales)}).` : 'No region records for these filters.');
    setText('profitInsight', bestProfit ? `${bestProfit.key} has the highest profit (${money(bestProfit.profit)}).` : 'No profit records for these filters.');
    setText('returnInsight', highestReturn ? `${highestReturn.key} has the highest return rate (${highestReturn.rate.toFixed(2)}%).` : 'No return records for these filters.');

    // Findings are calculated from the complete unfiltered data.
    const allCategories = groupBy(allOrders, r => r.Category).sort((a, b) => b.sales - a.sales);
    const allRegions = groupBy(allOrders, r => r.Region).sort((a, b) => b.sales - a.sales);
    const allYears = groupBy(allOrders, r => r._date.getFullYear());
    const losses = groupBy(allOrders, r => r['Sub-Category']).filter(x => x.profit < 0).sort((a, b) => a.profit - b.profit);
    const findings = [];
    if (allCategories[0]) findings.push(`${allCategories[0].key} is the top sales category (${money(allCategories[0].sales)}).`);
    if (allRegions[0]) findings.push(`${allRegions[0].key} has the highest regional sales (${money(allRegions[0].sales)}).`);
    const highestYear = allYears.reduce((best, item) => !best || item.sales > best.sales ? item : best, null);
    if (highestYear) findings.push(`Sales are highest in ${highestYear.key} (${money(highestYear.sales)}).`);
    if (losses[0]) findings.push(`${losses[0].key} has the largest overall loss (${money(losses[0].profit)}).`);
    const findingsList = byId('keyFindings');
    if (findingsList) {
      findingsList.innerHTML = '';
      findings.forEach(value => { const li = document.createElement('li'); li.textContent = value; findingsList.appendChild(li); });
    }

    setText('dataStatus', `Loaded ${allOrders.length.toLocaleString()} order lines. Current filters include ${rows.length.toLocaleString()} order lines.`);
    renderOrders();
    if (typeof window.updateChartsTheme === 'function') window.updateChartsTheme();
  }

  function renderOrders() {
    const searchBox = byId('orderSearch');
    const query = searchBox ? searchBox.value.trim().toLowerCase() : '';
    matchingOrderRows = filteredOrders().filter(o => [o['Order ID'], o['Customer Name'], o['Product Name'], o.Category, o.Region]
      .some(value => String(value || '').toLowerCase().includes(query)));
    matchingOrderRows.sort((a, b) => b._date - a._date);
    visibleOrderRows = matchingOrderRows.slice(0, 100);

    const table = byId('ordersTable');
    if (!table) return;
    table.innerHTML = '';
    if (!visibleOrderRows.length) {
      const tr = document.createElement('tr');
      const td = document.createElement('td'); td.colSpan = 8; td.textContent = 'No matching order lines found.';
      tr.appendChild(td); table.appendChild(tr);
    } else {
      visibleOrderRows.forEach(order => {
        const tr = document.createElement('tr');
        const values = [order['Order ID'], order['Customer Name'], order['Order Date'], order.Category, order['Product Name'], order.Quantity, money(order.Sales), money(order.Profit)];
        values.forEach(value => { const td = document.createElement('td'); td.textContent = value; tr.appendChild(td); });
        table.appendChild(tr);
      });
    }
    setText('ordersMessage', `Found ${matchingOrderRows.length.toLocaleString()} matching order lines. Showing up to ${visibleOrderRows.length} rows in the table. CSV export downloads all matching rows.`);
  }

  function downloadCSV() {
    if (!matchingOrderRows.length) { window.alert('There are no matching order records to download.'); return; }
    const fields = ['Order ID', 'Customer Name', 'Order Date', 'Category', 'Product Name', 'Quantity', 'Sales', 'Profit'];
    const rows = [fields, ...matchingOrderRows.map(order => fields.map(field => order[field]))];
    const csv = rows.map(row => row.map(value => '"' + String(value ?? '').replace(/"/g, '""') + '"').join(',')).join('\r\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a'); link.href = url; link.download = 'retail_sales_filtered_orders.csv';
    document.body.appendChild(link); link.click(); link.remove(); URL.revokeObjectURL(url);
  }

  async function loadData() {
    try {
      const [ordersResponse, returnsResponse] = await Promise.all([fetch('./data/orders.csv'), fetch('./data/returns.csv')]);
      if (!ordersResponse.ok || !returnsResponse.ok) throw new Error('The CSV files could not be loaded.');
      const [ordersText, returnsText] = await Promise.all([ordersResponse.text(), returnsResponse.text()]);
      allOrders = parseCSV(ordersText).map(order => ({ ...order, _date: parseOrderDate(order['Order Date']) })).filter(order => !Number.isNaN(order._date.getTime()));
      parseCSV(returnsText).forEach(row => { if (row['Order ID']) returnedOrderIds.add(row['Order ID']); });
      if (!allOrders.length) throw new Error('The orders CSV file has no usable records.');
      setText('connectionStatus', 'Sample Data Ready');
      updateDashboard();
    } catch (error) {
      console.error('Dashboard data error:', error);
      setText('connectionStatus', 'Data Load Error');
      setText('dataStatus', 'Unable to load CSV data. Make sure docs/data/orders.csv and docs/data/returns.csv are uploaded. Open the site through GitHub Pages or a local web server, not directly as a file.');
      ['totalSales', 'totalProfit', 'totalOrders', 'totalCustomers'].forEach(id => setText(id, 'Not available'));
      const table = byId('ordersTable');
      if (table) table.innerHTML = '<tr><td colspan="8">Unable to load data files.</td></tr>';
      setText('ordersMessage', 'Check the data folder and reload the page.');
    }
  }

  const apply = byId('applyFilters');
  if (apply) apply.addEventListener('click', updateDashboard);
  const reset = byId('resetFilters');
  if (reset) reset.addEventListener('click', function () {
    ['yearFilter', 'categoryFilter', 'regionFilter'].forEach(id => { if (byId(id)) byId(id).value = 'All'; });
    if (byId('orderSearch')) byId('orderSearch').value = '';
    updateDashboard();
  });
  const search = byId('searchOrders');
  if (search) search.addEventListener('click', renderOrders);
  const searchInput = byId('orderSearch');
  if (searchInput) searchInput.addEventListener('keydown', event => { if (event.key === 'Enter') renderOrders(); });
  const exportButton = byId('exportOrders');
  if (exportButton) exportButton.addEventListener('click', downloadCSV);

  loadData();
})();
