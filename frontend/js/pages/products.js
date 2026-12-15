// pages/products.js – the products page (products.html)

const searchInput = document.getElementById('search-input');
const categoryFilter = document.getElementById('category-filter');
const lowStockOnly = document.getElementById('low-stock-only');
const clearFiltersButton = document.getElementById('clear-filters');
const loadingText = document.getElementById('products-loading');
const countText = document.getElementById('products-count');
const table = document.getElementById('products-table');
const tableBody = document.getElementById('products-body');
const emptyText = document.getElementById('products-empty');
const noResultsText = document.getElementById('products-no-results');

let latestRequestId = 0; // numbers each request, so late answers can be ignored
let searchTimer = null;  // for waiting until the user stops typing

// Is any filter in use?
function hasFilters() {
  return searchInput.value.trim() !== '' || categoryFilter.value !== '' || lowStockOnly.checked;
}

// Turn the filters into "?search=milo&low_stock=true" (or "" when there are none)
function buildQuery() {
  const params = new URLSearchParams();
  const search = searchInput.value.trim();

  if (search) params.set('search', search);
  if (categoryFilter.value) params.set('category_id', categoryFilter.value);
  if (lowStockOnly.checked) params.set('low_stock', 'true');

  const text = params.toString();
  return text ? `?${text}` : '';
}

// Fill the category dropdown
async function loadCategories() {
  try {
    const { categories } = await api.get('/categories');
    const options = categories
      .map((category) => `<option value="${category.id}">${escapeHtml(category.name)}</option>`)
      .join('');
    categoryFilter.innerHTML = `
      <option value="">All categories</option>
      <option value="none">Uncategorised</option>
      ${options}`;
  } catch (error) {
    showMessage(error.message);
  }
}

// Show the products in the table, or the right empty message
function renderProducts(products) {
  const count = products.length;
  const filtersOn = hasFilters();

  table.hidden = count === 0;
  emptyText.hidden = !(count === 0 && !filtersOn);
  noResultsText.hidden = !(count === 0 && filtersOn);
  clearFiltersButton.hidden = !filtersOn;
  countText.textContent = count === 1 ? 'Showing 1 product' : `Showing ${count} products`;

  tableBody.innerHTML = products
    .map((product) => {
      const name = escapeHtml(product.name);
      const category = product.category_name
        ? escapeHtml(product.category_name)
        : '<span class="text-muted">Uncategorised</span>';
      const description = product.description
        ? `<span class="cell-sub">${escapeHtml(product.description)}</span>`
        : '';

      // Edit and Delete are icon buttons; the hidden text tells screen readers which product
      return `
        <tr>
          <td>
            <a class="cell-title" href="product-details.html?id=${product.id}">${name}</a>
            ${description}
          </td>
          <td>${category}</td>
          <td>${product.quantity}</td>
          <td>${statusBadge(product.status)}</td>
          <td class="actions">
            <a class="btn btn-icon" href="product-form.html?id=${product.id}" title="Edit">
              <i class="bi bi-pencil" aria-hidden="true"></i><span class="visually-hidden">Edit ${name}</span>
            </a>
            <button class="btn btn-icon btn-icon-danger" type="button" title="Delete"
                    data-delete-id="${product.id}" data-name="${name}">
              <i class="bi bi-trash3" aria-hidden="true"></i><span class="visually-hidden">Delete ${name}</span>
            </button>
          </td>
        </tr>`;
    })
    .join('');
}

// Load the products from the backend, using the current filters
async function loadProducts() {
  const requestId = ++latestRequestId;

  clearMessage();
  loadingText.hidden = false;

  try {
    const { products } = await api.get(`/products${buildQuery()}`);
    if (requestId !== latestRequestId) return; // a newer request has started; ignore this one
    renderProducts(products);
  } catch (error) {
    if (requestId !== latestRequestId) return;
    showMessage(error.message);
  } finally {
    if (requestId === latestRequestId) {
      loadingText.hidden = true;
    }
  }
}

// ---------- Filters ----------

// Search: wait until the user pauses typing
searchInput.addEventListener('input', () => {
  clearTimeout(searchTimer);
  searchTimer = setTimeout(loadProducts, 300);
});

categoryFilter.addEventListener('change', loadProducts);
lowStockOnly.addEventListener('change', loadProducts);

clearFiltersButton.addEventListener('click', () => {
  searchInput.value = '';
  categoryFilter.value = '';
  lowStockOnly.checked = false;
  loadProducts();
  searchInput.focus();
});

// ---------- Deleting ----------

// One listener for every Delete button in the table
tableBody.addEventListener('click', async (event) => {
  const button = event.target.closest('[data-delete-id]');
  if (!button) return; // the click wasn't on a Delete button

  const productName = button.dataset.name;
  const confirmed = window.confirm(`Delete "${productName}"? This cannot be undone.`);
  if (!confirmed) return;

  button.disabled = true;

  try {
    const { message } = await api.delete(`/products/${button.dataset.deleteId}`);
    await loadProducts();
    showMessage(message, 'success');
  } catch (error) {
    showMessage(error.message);
    button.disabled = false;
  }
});

// ---------- Start ----------

// Opened from the dashboard or the bell as products.html?low_stock=true
if (getQueryParam('low_stock') === 'true') {
  lowStockOnly.checked = true;
}

// Opened from the top-bar search on another page as products.html?search=milo
const searchFromAddress = getQueryParam('search');
if (searchFromAddress) {
  searchInput.value = searchFromAddress;
}

loadCategories();
loadProducts();