// pages/sales.js – the sales history page (sales.html, or sales.html?date=2026-12-12)

const dateInput = document.getElementById('sales-date');
const previousButton = document.getElementById('previous-day');
const nextButton = document.getElementById('next-day');
const todayButton = document.getElementById('today-button');
const loadingText = document.getElementById('sales-loading');
const summaryBox = document.getElementById('sales-summary');
const summaryDay = document.getElementById('summary-day');
const summarySales = document.getElementById('summary-sales');
const summaryItems = document.getElementById('summary-items');
const salesList = document.getElementById('sales-list');
const emptyText = document.getElementById('sales-empty');

let latestRequestId = 0; // so a slow answer for an old date can't replace a newer one

// ---------- Date helpers (all dates are "YYYY-MM-DD", in UTC like the backend) ----------

// True only for a real date such as "2026-12-14" (not "2026-02-30" or "hello")
function isValidDateText(text) {
  if (typeof text !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(text)) {
    return false;
  }
  const date = new Date(`${text}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === text;
}

// Move a date forwards or backwards: shiftDate("2026-12-01", -1) → "2026-11-30"
function shiftDate(text, days) {
  const date = new Date(`${text}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

// "2026-12-14" → "Monday 14 December 2026"
function formatDay(text) {
  return new Date(`${text}T00:00:00Z`).toLocaleDateString('en-GB', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  });
}

// "2026-12-14T16:45:03Z" → "4:45 pm"
function formatTime(isoText) {
  return new Date(isoText).toLocaleTimeString('en-GB', {
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  });
}

// "1 sale", "3 sales"
function plural(count, word) {
  return count === 1 ? `1 ${word}` : `${count} ${word}s`;
}

// ---------- Drawing the page ----------

function renderSales(data) {
  // The day's totals: Showing / Sales / Items sold
  summaryDay.textContent = formatDay(data.date);
  summarySales.textContent = data.total_sales;
  summaryItems.textContent = data.total_items;
  summaryBox.hidden = false;

  emptyText.hidden = data.sales.length > 0;

  salesList.innerHTML = data.sales
    .map((sale) => {
      const items = sale.items
        .map((item) => `
          <li>
            <span>${escapeHtml(item.product_name)}</span>
            <span class="tabular-nums">× ${item.quantity}</span>
          </li>`)
        .join('');

      const note = sale.note
        ? `<span class="text-muted">Note: ${escapeHtml(sale.note)}</span>`
        : '<span></span>';

      return `
        <article class="st-card sale-card">
          <div class="sale-card-head">
            <span class="stat-icon"><i class="bi bi-receipt" aria-hidden="true"></i></span>
            <h2 class="sale-card-title">Sale #${sale.id}</h2>
            <span class="text-muted ms-auto">${formatTime(sale.created_at)}</span>
          </div>
          <ul class="sale-items">${items}</ul>
          <div class="sale-card-foot">
            ${note}
            <strong>${plural(sale.total_items, 'item')}</strong>
          </div>
        </article>`;
    })
    .join('');
}

// ---------- Loading a day ----------

async function loadSales(date) {
  const requestId = ++latestRequestId;

  clearMessage();
  loadingText.hidden = false;

  // Show the chosen date, and switch off "Next day" on today (no future sales)
  dateInput.value = date;
  nextButton.disabled = date >= todayISO();

  // Keep the date in the address, so refreshing stays on the same day
  const url = new URL(window.location.href);
  url.searchParams.set('date', date);
  window.history.replaceState(null, '', url);

  try {
    const data = await api.get(`/sales?date=${date}`);
    if (requestId !== latestRequestId) return; // a newer date was chosen meanwhile
    renderSales(data);
  } catch (error) {
    if (requestId !== latestRequestId) return;
    salesList.innerHTML = '';
    summaryBox.hidden = true;
    emptyText.hidden = true;
    showMessage(error.message);
  } finally {
    if (requestId === latestRequestId) {
      loadingText.hidden = true;
    }
  }
}

// ---------- Moving between days ----------

dateInput.addEventListener('change', () => {
  if (isValidDateText(dateInput.value)) {
    loadSales(dateInput.value);
  }
});

previousButton.addEventListener('click', () => {
  loadSales(shiftDate(dateInput.value, -1));
});

nextButton.addEventListener('click', () => {
  const next = shiftDate(dateInput.value, 1);
  if (next <= todayISO()) {
    loadSales(next);
  }
});

todayButton.addEventListener('click', () => {
  loadSales(todayISO());
});

// ---------- Start ----------

dateInput.max = todayISO(); // the date picker won't offer future days

const dateFromAddress = getQueryParam('date');
loadSales(isValidDateText(dateFromAddress) ? dateFromAddress : todayISO());
