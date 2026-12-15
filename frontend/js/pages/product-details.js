// pages/product-details.js – one product: details, restock and stock history (product-details.html?id=8)

const productId = getQueryParam('id');

const loadingText = document.getElementById('details-loading');
const content = document.getElementById('details-content');
const title = document.getElementById('product-title');
const breadcrumbCurrent = document.getElementById('breadcrumb-current');
const statusBox = document.getElementById('product-status');
const quantityValue = document.getElementById('product-quantity');
const categoryValue = document.getElementById('product-category');
const lowStockValue = document.getElementById('product-low-stock');
const descriptionValue = document.getElementById('product-description');
const editLink = document.getElementById('edit-link');
const restockForm = document.getElementById('restock-form');
const restockQuantity = document.getElementById('restock-quantity');
const restockNote = document.getElementById('restock-note');
const restockButton = document.getElementById('restock-button');
const historyTable = document.getElementById('history-table');
const historyBody = document.getElementById('history-body');
const historyEmpty = document.getElementById('history-empty');

// The words and chip colour for each kind of stock change
const MOVEMENT_LABELS = {
  restock: { text: 'Restock', className: 'chip-purple' },
  sale: { text: 'Sale', className: 'chip-grey' },
  adjustment: { text: 'Adjustment', className: 'chip-grey' },
};

// Fill in the product's details
function renderProduct(product) {
  title.textContent = product.name;
  breadcrumbCurrent.textContent = product.name;
  document.title = `${product.name} – ShopTrack`;
  statusBox.innerHTML = statusBadge(product.status);
  quantityValue.textContent = product.quantity;
  categoryValue.textContent = product.category_name || 'Uncategorised';
  lowStockValue.textContent = product.low_stock_level;
  descriptionValue.textContent = product.description || 'No description';
  editLink.href = `product-form.html?id=${product.id}`;
}

// Fill in the stock history table, newest first
function renderHistory(history) {
  historyTable.hidden = history.length === 0;
  historyEmpty.hidden = history.length > 0;

  historyBody.innerHTML = history
    .map((movement) => {
      const isIncrease = movement.quantity_change > 0;
      const change = isIncrease ? `+${movement.quantity_change}` : `${movement.quantity_change}`;
      const colour = isIncrease ? 'change-up' : 'change-down';
      const label = MOVEMENT_LABELS[movement.type] || { text: movement.type, className: 'chip-grey' };
      const note = movement.note
        ? escapeHtml(movement.note)
        : '<span class="text-muted">–</span>';

      return `
        <tr>
          <td class="text-nowrap">${formatDateTime(movement.created_at)}</td>
          <td><span class="status-chip ${label.className}">${escapeHtml(label.text)}</span></td>
          <td class="fw-semibold ${colour}">${change}</td>
          <td>${note}</td>
        </tr>`;
    })
    .join('');
}

// Load the product and its history (one request gives both)
async function loadDetails() {
  try {
    const { product, history } = await api.get(
      `/products/${encodeURIComponent(productId)}/history`
    );
    renderProduct(product);
    renderHistory(history);
    content.hidden = false;
  } catch (error) {
    showMessage(error.message);
  } finally {
    loadingText.hidden = true;
  }
}

// Show "Product added" or "Changes saved" after coming from the form
function showSavedMessage() {
  const saved = getQueryParam('saved');
  if (!saved) return;

  if (saved === 'added') showMessage('Product added', 'success');
  if (saved === 'updated') showMessage('Changes saved', 'success');

  // Remove "&saved=..." from the address, so refreshing doesn't show the message again
  const url = new URL(window.location.href);
  url.searchParams.delete('saved');
  window.history.replaceState(null, '', url);
}

// ---------- Restocking ----------

restockForm.addEventListener('submit', async (event) => {
  event.preventDefault();
  clearMessage('restock-message');

  const text = restockQuantity.value.trim();
  const quantity = Number(text);

  if (text === '' || !Number.isInteger(quantity) || quantity <= 0) {
    showMessage('Enter a whole number above 0', 'danger', 'restock-message');
    restockQuantity.focus();
    return;
  }

  setLoading(restockButton, true, 'Adding stock...');

  try {
    const { product } = await api.post(`/products/${encodeURIComponent(productId)}/restock`, {
      quantity,
      note: restockNote.value.trim(),
    });

    restockForm.reset();
    await loadDetails(); // refresh the numbers and history
    showMessage(
      `Added ${quantity} to ${product.name}. New quantity: ${product.quantity}`,
      'success',
      'restock-message'
    );
  } catch (error) {
    showMessage(error.message, 'danger', 'restock-message');
  } finally {
    setLoading(restockButton, false);
  }
});

// ---------- Start ----------

if (!productId) {
  loadingText.hidden = true;
  showMessage('No product was chosen. Go back to Products and pick one');
} else {
  showSavedMessage();
  loadDetails();
}