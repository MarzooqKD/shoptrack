// pages/record-sale.js – the record sale page (record-sale.html)

const loadingText = document.getElementById('sale-loading');
const noStockText = document.getElementById('no-stock');
const content = document.getElementById('sale-content');
const addForm = document.getElementById('add-item-form');
const productSelect = document.getElementById('sale-product');
const availableText = document.getElementById('sale-available');
const quantityInput = document.getElementById('sale-quantity');
const cartTable = document.getElementById('cart-table');
const cartBody = document.getElementById('cart-body');
const cartEmpty = document.getElementById('cart-empty');
const cartTotal = document.getElementById('cart-total');
const noteInput = document.getElementById('sale-note');
const completeButton = document.getElementById('complete-sale-button');

let products = []; // all my products, from the backend
let cart = [];     // the sale being built: [{ product_id, name, quantity }]

// ---------- Small helpers ----------

function findProduct(id) {
  return products.find((product) => product.id === Number(id));
}

// How many of this product are already in the sale
function quantityInCart(productId) {
  return cart.find((item) => item.product_id === productId)?.quantity ?? 0;
}

// How many more of this product can still be added
function availableToAdd(product) {
  return product.quantity - quantityInCart(product.id);
}

function totalItems() {
  return cart.reduce((total, item) => total + item.quantity, 0);
}

// ---------- Drawing the page ----------

// The "12 available" chip under the dropdown
function updateAvailable() {
  const product = findProduct(productSelect.value);
  if (!product) {
    availableText.innerHTML = '';
    return;
  }

  const inCart = quantityInCart(product.id);
  const left = availableToAdd(product);
  const chipColour = left === 0 ? 'status-out_of_stock' : 'status-in_stock';
  const alreadyText = inCart > 0 ? `<span>${inCart} already in this sale</span>` : '';

  // Only numbers go into this HTML, so there is nothing to escape
  availableText.innerHTML = `
    <span class="status-chip ${chipColour}">${left} available</span>
    ${alreadyText}`;
}

// The product dropdown: only products that are in stock
function renderProductOptions() {
  const inStock = products.filter((product) => product.quantity > 0);

  noStockText.hidden = inStock.length > 0;
  content.hidden = inStock.length === 0;

  const options = inStock
    .map((product) => `
      <option value="${product.id}">
        ${escapeHtml(product.name)} (${product.quantity} in stock)
      </option>`)
    .join('');

  productSelect.innerHTML = `<option value="">Choose a product</option>${options}`;
  updateAvailable();
}

// The sale table, the total and the Complete button
function renderCart() {
  const hasItems = cart.length > 0;

  cartTable.hidden = !hasItems;
  cartEmpty.hidden = hasItems;
  cartTotal.textContent = totalItems();
  completeButton.disabled = !hasItems;

  cartBody.innerHTML = cart
    .map((item) => {
      const name = escapeHtml(item.name);
      return `
        <tr>
          <td class="fw-medium">${name}</td>
          <td>${item.quantity}</td>
          <td class="actions">
            <button type="button" class="btn btn-icon btn-icon-danger" title="Remove" data-remove-id="${item.product_id}">
              <i class="bi bi-trash3" aria-hidden="true"></i><span class="visually-hidden">Remove ${name}</span>
            </button>
          </td>
        </tr>`;
    })
    .join('');

  updateAvailable();
}

// ---------- Loading ----------

async function loadProducts() {
  try {
    const data = await api.get('/products');
    products = data.products;
    renderProductOptions();
  } catch (error) {
    showMessage(error.message);
  } finally {
    loadingText.hidden = true;
  }
}

// ---------- Adding an item ----------

productSelect.addEventListener('change', () => {
  clearMessage();
  updateAvailable();
});

addForm.addEventListener('submit', (event) => {
  event.preventDefault();
  clearMessage();

  const product = findProduct(productSelect.value);
  const text = quantityInput.value.trim();
  const quantity = Number(text);

  if (!product) {
    showMessage('Choose a product first');
    productSelect.focus();
    return;
  }
  if (text === '' || !Number.isInteger(quantity) || quantity <= 0) {
    showMessage('Quantity must be a whole number above 0');
    quantityInput.focus();
    return;
  }

  const left = availableToAdd(product);
  if (quantity > left) {
    showMessage(
      left === 0
        ? `All ${product.quantity} of ${product.name} are already in this sale`
        : `Only ${left} more of ${product.name} available`
    );
    quantityInput.focus();
    return;
  }

  // Same product again? Add to its line instead of making a new one
  const existing = cart.find((item) => item.product_id === product.id);
  if (existing) {
    existing.quantity += quantity;
  } else {
    cart.push({ product_id: product.id, name: product.name, quantity });
  }

  renderCart();

  // Ready for the next item
  productSelect.value = '';
  quantityInput.value = 1;
  updateAvailable();
  productSelect.focus();
});

// ---------- Removing an item ----------

cartBody.addEventListener('click', (event) => {
  const button = event.target.closest('[data-remove-id]');
  if (!button) return;

  const productId = Number(button.dataset.removeId);
  cart = cart.filter((item) => item.product_id !== productId);
  renderCart();
  productSelect.focus();
});

// ---------- Completing the sale ----------

completeButton.addEventListener('click', async () => {
  if (cart.length === 0) return;

  clearMessage();
  const itemCount = totalItems();
  setLoading(completeButton, true, 'Recording sale...');

  try {
    const { sale } = await api.post('/sales', {
      items: cart.map((item) => ({ product_id: item.product_id, quantity: item.quantity })),
      note: noteInput.value.trim(),
    });

    // Start a fresh sale
    cart = [];
    noteInput.value = '';
    renderCart();
    await loadProducts(); // stock numbers have changed

    const items = itemCount === 1 ? '1 item' : `${itemCount} items`;
    showMessage(`Sale #${sale.id} recorded: ${items}.`, 'success');
  } catch (error) {
    showMessage(error.message);

    // Not enough stock: someone else may have sold some, so get the latest numbers
    if (error.status === 409) {
      await loadProducts();
    }
  } finally {
    setLoading(completeButton, false);
    completeButton.disabled = cart.length === 0;
    window.scrollTo(0, 0); // the message is at the top of the page
  }
});

// ---------- Don't lose an unfinished sale ----------

window.addEventListener('beforeunload', (event) => {
  if (cart.length > 0) {
    event.preventDefault();
    event.returnValue = ''; // some browsers need this to show the warning
  }
});

// ---------- Start ----------

loadProducts();