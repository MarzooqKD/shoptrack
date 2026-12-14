// pages/dashboard.js – the dashboard page (dashboard.html)

let salesChart = null; // the chart, kept so we can replace it when reloading

// "2026-12-10" → "Thu 10"
function formatShortDay(dateText) {
  return new Date(`${dateText}T00:00:00Z`).toLocaleDateString('en-GB', {
    weekday: 'short',
    day: 'numeric',
    timeZone: 'UTC',
  });
}

// "Welcome back, Marzooq"
function showWelcome() {
  const user = getCurrentUser();
  const firstName = (user?.full_name || '').split(' ')[0];
  document.getElementById('welcome').textContent = firstName
    ? `Welcome back, ${firstName}`
    : 'Welcome back';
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
  const labels = days.map((day) => formatShortDay(day.date));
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
        backgroundColor: '#1F7A6D',
        borderRadius: 4,
      }],
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: { display: false },
      },
      scales: {
        y: { beginAtZero: true, ticks: { precision: 0 } },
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

// Top 5 best sellers
function showBestSellers(sellers) {
  const list = document.getElementById('best-sellers-list');
  const empty = document.getElementById('best-sellers-empty');

  if (sellers.length === 0) {
    list.innerHTML = '';
    empty.hidden = false;
    return;
  }

  empty.hidden = true;
  list.innerHTML = sellers
    .map((seller) => `
      <li class="mb-1">
        ${escapeHtml(seller.name)}
        <span class="text-muted">– ${seller.quantity_sold} sold</span>
      </li>`)
    .join('');
}

// Products running low, each with a Restock link
function showLowStock(items) {
  const tableBody = document.getElementById('low-stock-body');
  const empty = document.getElementById('low-stock-empty');

  if (items.length === 0) {
    tableBody.innerHTML = '';
    empty.hidden = false;
    return;
  }

  empty.hidden = true;
  tableBody.innerHTML = items
    .map((product) => {
      const status = product.quantity === 0 ? 'out_of_stock' : 'low_stock';
      return `
        <tr>
          <td>${escapeHtml(product.name)}</td>
          <td>${product.quantity}</td>
          <td>${statusBadge(status)}</td>
          <td class="text-end">
            <a class="btn btn-sm btn-outline-success" href="product-details.html?id=${product.id}">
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

    showStats(summary);
    showChart(summary.sales_last_7_days);
    showBestSellers(summary.best_sellers);
    showLowStock(summary.low_stock_items);

    content.hidden = false;
  } catch (error) {
    showMessage(error.message);
  } finally {
    loading.hidden = true;
  }
}

showWelcome();
loadDashboard();