// pages/dashboard.js – the dashboard page (dashboard.html)

let salesChart = null; // the bar chart, kept so we can replace it when reloading
let stockChart = null; // the stock health donut

// Colours from our design (same as css/style.css)
const COLOURS = {
  purple: '#6C47C9',
  purpleDark: '#4A2D9C', // today's bar
  grid: '#F0EEF5',
  text: '#6B6880',
  inStock: '#1E9E63',
  lowStock: '#C98500',
  outOfStock: '#C42B1C',
};

// Charts use our font and grey text
Chart.defaults.font.family = "'Inter', system-ui, sans-serif";
Chart.defaults.color = COLOURS.text;

// "2026-12-10" → "Thu 10"
function formatShortDay(dateText) {
  return new Date(`${dateText}T00:00:00Z`).toLocaleDateString('en-GB', {
    weekday: 'short',
    day: 'numeric',
    timeZone: 'UTC',
  });
}

// "Good morning, Marzooq" / "Good afternoon..." / "Good evening..."
function showWelcome() {
  const user = getCurrentUser();
  const firstName = (user?.full_name || '').split(' ')[0];
  const hour = new Date().getHours();
  const greeting = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';
  document.getElementById('welcome').textContent = firstName
    ? `${greeting}, ${firstName}`
    : greeting;
}

// The four number cards
function showStats(summary) {
  document.getElementById('stat-items-sold-today').textContent = summary.items_sold_today;
  document.getElementById('stat-sales-today').textContent = summary.sales_today;
  document.getElementById('stat-total-products').textContent = summary.total_products;
  document.getElementById('stat-low-stock-count').textContent = summary.low_stock_count;
  document.getElementById('stat-out-of-stock-count').textContent = summary.out_of_stock_count;
}

// The 7-day bar chart
function showChart(days) {
  // The last bar is today: label it "Today" and give it a darker purple
  const labels = days.map((day, index) => (index === days.length - 1 ? 'Today' : formatShortDay(day.date)));
  const values = days.map((day) => day.items_sold);
  const canvas = document.getElementById('sales-chart');

  // Remove the old chart before drawing a new one
  if (salesChart) {
    salesChart.destroy();
  }

  salesChart = new Chart(canvas, {
    type: 'bar',
    data: {
      labels,
      datasets: [{
        label: 'Items sold',
        data: values,
        backgroundColor: days.map((day, index) =>
          index === days.length - 1 ? COLOURS.purpleDark : COLOURS.purple
        ),
        borderRadius: 6,
        maxBarThickness: 44,
      }],
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: { display: false },
      },
      scales: {
        y: {
          beginAtZero: true,
          ticks: { precision: 0 },
          grid: { color: COLOURS.grid },
          border: { display: false },
        },
        x: { grid: { display: false } },
      },
    },
  });

  // A text description of the chart for screen readers
  const description = days
    .map((day, index) => `${labels[index]}: ${day.items_sold}`)
    .join(', ');
  canvas.setAttribute('aria-label', `Items sold over the last 7 days. ${description}`);
}

// The stock health donut: in stock, low stock and out of stock
function showStockHealth(summary) {
  // low_stock_count includes products that are out of stock, so we split them
  const outOfStock = summary.out_of_stock_count;
  const lowOnly = summary.low_stock_count - outOfStock;
  const inStock = summary.total_products - summary.low_stock_count;

  document.getElementById('stock-total').textContent = summary.total_products;
  document.getElementById('legend-in').textContent = inStock;
  document.getElementById('legend-low').textContent = lowOnly;
  document.getElementById('legend-out').textContent = outOfStock;

  const canvas = document.getElementById('stock-chart');
  canvas.setAttribute(
    'aria-label',
    `Stock health: ${inStock} in stock, ${lowOnly} low, ${outOfStock} out of stock`
  );

  if (stockChart) {
    stockChart.destroy();
  }

  // No products yet: show a grey ring instead of an empty chart
  const noProducts = summary.total_products === 0;

  stockChart = new Chart(canvas, {
    type: 'doughnut',
    data: {
      labels: ['In stock', 'Low stock', 'Out of stock'],
      datasets: [{
        data: noProducts ? [1] : [inStock, lowOnly, outOfStock],
        backgroundColor: noProducts
          ? ['#EFEDF4']
          : [COLOURS.inStock, COLOURS.lowStock, COLOURS.outOfStock],
        borderColor: '#FFFFFF',
        borderWidth: 3,
      }],
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      cutout: '66%',
      plugins: {
        legend: { display: false }, // our own legend is under the chart
        tooltip: { enabled: !noProducts },
      },
    },
  });
}

// Top 5 best sellers
function showBestSellers(sellers) {
  const table = document.getElementById('best-sellers-table');
  const tableBody = document.getElementById('best-sellers-body');
  const empty = document.getElementById('best-sellers-empty');

  table.hidden = sellers.length === 0;
  empty.hidden = sellers.length > 0;

  tableBody.innerHTML = sellers
    .map((seller) => `
      <tr>
        <td class="fw-medium">${escapeHtml(seller.name)}</td>
        <td class="text-end">${seller.quantity_sold}</td>
      </tr>`)
    .join('');
}

// Products running low, each with a Restock link
function showLowStock(items) {
  const table = document.getElementById('low-stock-table');
  const tableBody = document.getElementById('low-stock-body');
  const empty = document.getElementById('low-stock-empty');

  table.hidden = items.length === 0;
  empty.hidden = items.length > 0;
  tableBody.innerHTML = items
    .map((product) => {
      const status = product.quantity === 0 ? 'out_of_stock' : 'low_stock';
      return `
        <tr>
          <td class="fw-medium">${escapeHtml(product.name)}</td>
          <td>${product.quantity}</td>
          <td>${statusBadge(status)}</td>
          <td class="actions">
            <a class="fw-semibold text-decoration-none" href="product-details.html?id=${product.id}">
              Restock<span class="visually-hidden"> ${escapeHtml(product.name)}</span>
            </a>
          </td>
        </tr>`;
    })
    .join('');
}

// Load everything from the backend and fill the page
async function loadDashboard() {
  const loading = document.getElementById('dashboard-loading');
  const content = document.getElementById('dashboard-content');

  clearMessage();
  loading.hidden = false;

  try {
    const summary = await api.get('/dashboard');

    // Show the content first, so the charts can measure their space
    content.hidden = false;

    showStats(summary);
    showChart(summary.sales_last_7_days);
    showStockHealth(summary);
    showBestSellers(summary.best_sellers);
    showLowStock(summary.low_stock_items);
  } catch (error) {
    showMessage(error.message);
  } finally {
    loading.hidden = true;
  }
}

showWelcome();
loadDashboard();