// ui.js – small helpers every page uses: messages, loading buttons, dates and safety.

// Show a message in the page's message area (an element with id="message").
// type: 'danger' (red, the default), 'success' (green) or 'warning' (yellow)
function showMessage(text, type = 'danger', elementId = 'message') {
  const box = document.getElementById(elementId);
  if (!box) return;
  box.className = `alert alert-${type}`;
  box.setAttribute('role', type === 'danger' ? 'alert' : 'status');
  box.textContent = text;
  box.hidden = false;
}

// Hide the message area
function clearMessage(elementId = 'message') {
  const box = document.getElementById(elementId);
  if (!box) return;
  box.hidden = true;
  box.textContent = '';
}

// Disable a button and change its text while something is loading
function setLoading(button, isLoading, loadingText = 'Please wait...') {
  if (!button) return;
  if (isLoading) {
    button.dataset.originalText = button.textContent;
    button.textContent = loadingText;
    button.disabled = true;
  } else {
    button.textContent = button.dataset.originalText || button.textContent;
    button.disabled = false;
  }
}

// Make text safe to put inside HTML (stops anyone injecting code through product names, notes, etc.)
function escapeHtml(text) {
  return String(text ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

// "2026-12-10T16:45:03Z" → "10 Dec 2026, 4:45 pm"
function formatDateTime(isoText) {
  return new Date(isoText).toLocaleString('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

// "2026-12-10" or a full date → "10 Dec 2026"
function formatDate(isoText) {
  return new Date(isoText).toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

// Today as "YYYY-MM-DD" (Ghana uses UTC, matching the backend)
function todayISO() {
  return new Date().toISOString().slice(0, 10);
}

// Read a value from the address, e.g. the 8 in product-form.html?id=8
function getQueryParam(name) {
  return new URLSearchParams(window.location.search).get(name);
}

// The words and colour for a product's stock status
function statusBadge(status) {
  const badges = {
    in_stock: { text: 'In stock', className: 'text-bg-success' },
    low_stock: { text: 'Low stock', className: 'text-bg-warning' },
    out_of_stock: { text: 'Out of stock', className: 'text-bg-danger' },
  };
  const badge = badges[status] || { text: status, className: 'text-bg-secondary' };
  return `<span class="badge ${badge.className}">${escapeHtml(badge.text)}</span>`;
}