// pages/sales.js – the sales history page (sales.html, or sales.html?date=2026-12-12)

const dateInput = document.getElementById('sales-date');
const previousButton = document.getElementById('previous-day');
const nextButton = document.getElementById('next-day');
const todayButton = document.getElementById('today-button');
const loadingText = document.getElementById('sales-loading');
const summaryText = document.getElementById('sales-summary');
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
  const day = formatDay(data.date);

  summaryText.textContent = data.total_sales === 0
    ? `No sales on ${day}`
    : `${plural(data.total_sales, 'sale')}, ${plural(data.total_items, 'item')} sold on ${day}`;

  emptyText.hidden = data.sales.length > 0;

  salesList.innerHTML = data.sales
    .map((sale) => {
      const items = sale.items
        .map((item) => `
          <li>
            ${escapeHtml(item.product_name)}
            <span class="text-muted">× ${item.quantity}</span>
          </li>`)
        .join('');

      const note = sale.note
        ? `<p class="small text-muted mb-0">Note: ${escapeHtml(sale.note)}</p>`
        : '';

      return `
        <article class="card mb-3">
          <div class="card-body">
            <div class="d-flex justify-content-between flex-wrap gap-2 mb-2">
              <h2 class="h6 mb-0">Sale #${sale.id}</h2>
              <span class="text-muted">${formatTime(sale.created_at)}</span>
            </div>
            <ul class="mb-2">${items}</ul>
            <p class="fw-semibold mb-1">${plural(sale.total_items, 'item')}</p>
            ${note}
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
    summaryText.textContent = '';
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
