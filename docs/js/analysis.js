// Analysis page: reads the published CSV files so GitHub Pages works without MySQL/Express.
let allOrders = [];
let returnedOrderIds = new Set();
let charts = {};
let visibleOrderRows = [];
const money = value => '$' + Number(value || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

// Small CSV reader that supports quoted values and commas inside product names.
function parseCSV(text) {
  const rows = [];
  let row = [], field = '', quoted = false;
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
  return rows.filter(r => r.length === headers.length).map(r => Object.fromEntries(headers.map((h, i) => [h, r[i]])));
}
function parseOrderDate(value) {
  const parts = String(value).split('/');
  return new Date(Number(parts[2]), Number(parts[0]) - 1, Number(parts[1]));
}
function selectedFilters() {
  return {
    year: document.getElementById('yearFilter').value,
    category: document.getElementById('categoryFilter').value,
    region: document.getElementById('regionFilter').value
  };
}
function filterOrders() {
  const f = selectedFilters();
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
    item.sales += Number(row.Sales);
    item.profit += Number(row.Profit);
    item.orders.add(row['Order ID']);
    item.customers.add(row['Customer ID']);
  });
  return Array.from(map.values());
}
function sortBySales(rows) { return rows.sort((a, b) => b.sales - a.sales); }
function fmt(value) { return Number(value || 0).toLocaleString('en-US', { maximumFractionDigits: 2 }); }
function makeChart(id, type, labels, values, label, colour) {
  if (charts[id]) charts[id].destroy();
  const canvas = document.getElementById(id);
  charts[id] = new Chart(canvas, {
    type,
    data: { labels, datasets: [{ label, data: values, backgroundColor: colour, borderColor: colour, borderWidth: 2, tension: 0.25, fill: type === 'line' ? false : true }] },
    options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { display: true } }, scales: { y: { beginAtZero: true } } }
  });
}
window.updateChartsTheme = function () {
  const colour = document.body.classList.contains('dark-mode') ? '#e5e7eb' : '#475569';
  if (window.Chart) Chart.defaults.color = colour;
  Object.values(charts).forEach(chart => chart.update());
};
function setText(id, value) { const el = document.getElementById(id); if (el) el.textContent = value; }
function updateDashboard() {
  const rows = filterOrders();
  const orders = new Set(rows.map(r => r['Order ID']));
  const customers = new Set(rows.map(r => r['Customer ID']));
  const sales = rows.reduce((sum, r) => sum + Number(r.Sales), 0);
  const profit = rows.reduce((sum, r) => sum + Number(r.Profit), 0);
  setText('totalSales', money(sales)); setText('totalProfit', money(profit));
  setText('totalOrders', orders.size.toLocaleString()); setText('totalCustomers', customers.size.toLocaleString());

  const categories = sortBySales(groupBy(rows, r => r.Category));
  const regions = sortBySales(groupBy(rows, r => r.Region));
  const years = sortBySales(groupBy(rows, r => r._date.getFullYear())).sort((a, b) => a.key - b.key);
  const profits = groupBy(rows, r => r.Category).sort((a, b) => b.profit - a.profit);
  const returnRows = groupBy(rows, r => r.Category).map(item => {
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
  window.updateChartsTheme();

  const topCat = categories[0], topRegion = regions[0], bestYear = [...years].sort((a,b)=>b.sales-a.sales)[0];
  setText('categoryInsight', topCat ? `${topCat.key} has the highest sales in the selected data at ${money(topCat.sales)}.` : 'No category records for these filters.');
  setText('regionInsight', topRegion ? `${topRegion.key} is the highest-sales region in the selected data at ${money(topRegion.sales)}.` : 'No regional records for these filters.');
  setText('yearlyInsight', bestYear ? `${bestYear.key} has the highest sales among the years shown at ${money(bestYear.sales)}.` : 'No yearly records for these filters.');
  const bestProfit = [...profits].sort((a,b)=>b.profit-a.profit)[0];
  setText('profitInsight', bestProfit ? `${bestProfit.key} has the highest total profit in the selected data at ${money(bestProfit.profit)}.` : 'No profit records for these filters.');
  const highestReturn = [...returnRows].sort((a,b)=>b.rate-a.rate)[0];
  setText('returnInsight', highestReturn ? `${highestReturn.key} has the highest return rate in the selected data at ${highestReturn.rate.toFixed(2)}%.` : 'No return records for these filters.');

  const fullCats = sortBySales(groupBy(allOrders, r => r.Category));
  const fullRegions = sortBySales(groupBy(allOrders, r => r.Region));
  const fullYears = groupBy(allOrders, r => r._date.getFullYear()).sort((a,b)=>a.key-b.key);
  const fullLosses = groupBy(allOrders, r => r['Sub-Category']).filter(x => x.profit < 0).sort((a,b)=>a.profit-b.profit);
  const findings = [
    `${fullCats[0].key} is the top sales category (${money(fullCats[0].sales)}).`,
    `${fullRegions[0].key} has the highest regional sales (${money(fullRegions[0].sales)}).`,
    `Sales are highest in ${[...fullYears].sort((a,b)=>b.sales-a.sales)[0].key}.`,
    `${fullLosses[0].key} has the largest overall loss among sub-categories (${money(fullLosses[0].profit)}).`
  ];
  const list = document.getElementById('keyFindings');
  list.innerHTML = '';
  findings.forEach(item => { const li = document.createElement('li'); li.textContent = item; list.appendChild(li); });
  setText('dataStatus', `Loaded ${allOrders.length.toLocaleString()} order lines. Current filter shows ${rows.length.toLocaleString()} order lines.`);
  renderOrders();
}
function renderOrders() {
  const q = document.getElementById('orderSearch').value.trim().toLowerCase();
  const filtered = filterOrders().filter(o => [o['Order ID'], o['Customer Name'], o['Product Name'], o.Category, o.Region].some(v => String(v).toLowerCase().includes(q)));
  filtered.sort((a, b) => b._date - a._date);
  visibleOrderRows = filtered.slice(0, 50);
  const body = document.getElementById('ordersTable');
  body.innerHTML = '';
  if (visibleOrderRows.length === 0) {
    const tr = document.createElement('tr'); const td = document.createElement('td'); td.colSpan = 8; td.textContent = 'No matching order lines found.'; tr.appendChild(td); body.appendChild(tr);
  } else {
    visibleOrderRows.forEach(o => {
      const tr = document.createElement('tr');
      const vals = [o['Order ID'], o['Customer Name'], o['Order Date'], o.Category, o['Product Name'], o.Quantity, money(o.Sales), money(o.Profit)];
      vals.forEach(v => { const td = document.createElement('td'); td.textContent = v; tr.appendChild(td); });
      body.appendChild(tr);
    });
  }
  setText('ordersMessage', `Found ${filtered.length.toLocaleString()} matching order lines. Displaying ${visibleOrderRows.length} at a time.`);
}
function downloadCSV() {
  if (!visibleOrderRows.length) { alert('There are no matching order lines to download.'); return; }
  const fields = ['Order ID','Customer Name','Order Date','Category','Product Name','Quantity','Sales','Profit'];
  const rows = [fields, ...visibleOrderRows.map(o => fields.map(f => o[f]))];
  const csv = rows.map(row => row.map(v => '"' + String(v ?? '').replace(/"/g, '""') + '"').join(',')).join('\r\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const link = document.createElement('a'); const url = URL.createObjectURL(blob);
  link.href = url; link.download = 'retail_sales_filtered_orders.csv'; link.click(); URL.revokeObjectURL(url);
}
async function loadData() {
  try {
    const [ordersResponse, returnsResponse] = await Promise.all([fetch('data/orders.csv'), fetch('data/returns.csv')]);
    if (!ordersResponse.ok || !returnsResponse.ok) throw new Error('CSV data files could not be loaded.');
    const [ordersText, returnsText] = await Promise.all([ordersResponse.text(), returnsResponse.text()]);
    allOrders = parseCSV(ordersText).map(o => ({ ...o, _date: parseOrderDate(o['Order Date']) }));
    parseCSV(returnsText).forEach(r => returnedOrderIds.add(r['Order ID']));
    // Duplicate return rows are ignored because returnedOrderIds is a Set.
    if (!allOrders.length) throw new Error('The orders CSV file is empty.');
    updateDashboard();
  } catch (error) {
    console.error(error);
    setText('dataStatus', 'Unable to load the CSV data. Check that docs/data/orders.csv and docs/data/returns.csv are included in the repository.');
    setText('totalSales', 'Not available'); setText('totalProfit', 'Not available');
    setText('totalOrders', 'Not available'); setText('totalCustomers', 'Not available');
    document.getElementById('ordersTable').innerHTML = '<tr><td colspan="8">Unable to load data files.</td></tr>';
    setText('ordersMessage', 'Please check the data folder and reload this page.');
  }
}
document.getElementById('applyFilters').addEventListener('click', updateDashboard);
document.getElementById('resetFilters').addEventListener('click', function () {
  document.getElementById('yearFilter').value = 'All';
  document.getElementById('categoryFilter').value = 'All';
  document.getElementById('regionFilter').value = 'All';
  document.getElementById('orderSearch').value = '';
  updateDashboard();
});
document.getElementById('searchOrders').addEventListener('click', renderOrders);
document.getElementById('orderSearch').addEventListener('keydown', e => { if (e.key === 'Enter') renderOrders(); });
document.getElementById('exportOrders').addEventListener('click', downloadCSV);
loadData();
