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

// The words and colour for a product's stock status, as a small rounded "chip".
// The colours live in css/style.css (.status-in_stock, .status-low_stock, .status-out_of_stock)
function statusBadge(status) {
  const labels = {
    in_stock: 'In stock',
    low_stock: 'Low stock',
    out_of_stock: 'Out of stock',
  };
  const text = labels[status] || status;
  const colourClass = labels[status] ? `status-${status}` : 'chip-grey';
  return `<span class="status-chip ${colourClass}">${escapeHtml(text)}</span>`;
}

// Eye buttons that show or hide a password.
// HTML: <button type="button" class="password-toggle" data-toggle-password="password" ...>
// (the value is the id of the password input it controls)
function setupPasswordToggles() {
  document.querySelectorAll('[data-toggle-password]').forEach((button) => {
    const input = document.getElementById(button.dataset.togglePassword);
    if (!input) return;

    button.addEventListener('click', () => {
      const show = input.type === 'password';
      input.type = show ? 'text' : 'password';
      button.setAttribute('aria-label', show ? 'Hide password' : 'Show password');
      button.setAttribute('aria-pressed', String(show));
      button.innerHTML = `<i class="bi ${show ? 'bi-eye-slash' : 'bi-eye'}" aria-hidden="true"></i>`;
    });
  });
}
