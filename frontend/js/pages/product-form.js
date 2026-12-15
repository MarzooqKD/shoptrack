// pages/product-form.js – add a product, or edit one (product-form.html?id=8)

const productId = getQueryParam('id');
const isEditing = productId !== null;

const form = document.getElementById('product-form');
const formTitle = document.getElementById('form-title');
const formSubtitle = document.getElementById('form-subtitle');
const breadcrumbCurrent = document.getElementById('breadcrumb-current');
const formLoading = document.getElementById('form-loading');
const nameInput = document.getElementById('product-name');
const categorySelect = document.getElementById('product-category');
const descriptionInput = document.getElementById('product-description');
const quantityGroup = document.getElementById('quantity-group');
const quantityInput = document.getElementById('product-quantity');
const lowStockInput = document.getElementById('product-low-stock');
const saveButton = document.getElementById('save-button');
const cancelLink = document.getElementById('cancel-link');

// True for "0", "5", "120"; false for "", "-3", "2.5", "abc"
function isWholeNumber(text) {
  const number = Number(text);
  return text !== '' && Number.isInteger(number) && number >= 0;
}

// Fill the category dropdown
async function loadCategories() {
  const { categories } = await api.get('/categories');
  const options = categories
    .map((category) => `<option value="${category.id}">${escapeHtml(category.name)}</option>`)
    .join('');
  categorySelect.innerHTML = `<option value="">No category</option>${options}`;
}

// When editing: put the product's current details into the form
async function loadProductForEditing() {
  const { product } = await api.get(`/products/${encodeURIComponent(productId)}`);

  formTitle.textContent = `Edit ${product.name}`;
  document.title = `Edit ${product.name} – ShopTrack`;

  nameInput.value = product.name;
  categorySelect.value = product.category_id ?? '';
  descriptionInput.value = product.description ?? '';
  lowStockInput.value = product.low_stock_level;
}

// Get the page ready for adding or editing
async function setUpForm() {
  if (isEditing) {
    formTitle.textContent = 'Edit product';
    formSubtitle.textContent = "Change this product's details.";
    breadcrumbCurrent.textContent = 'Edit product';
    quantityGroup.hidden = true;
    saveButton.textContent = 'Save changes';
    cancelLink.href = `product-details.html?id=${encodeURIComponent(productId)}`;
  }

  try {
    await loadCategories(); // categories first, so the product's category can be selected
    if (isEditing) {
      await loadProductForEditing();
    }
    form.hidden = false;
    nameInput.focus();
  } catch (error) {
    showMessage(error.message);
  } finally {
    formLoading.hidden = true;
  }
}

form.addEventListener('submit', async (event) => {
  event.preventDefault();
  clearMessage();

  const name = nameInput.value.trim();
  const lowStock = lowStockInput.value.trim();
  const quantity = quantityInput.value.trim();

  // Quick checks before asking the server
  if (!name) {
    showMessage('Please enter a product name');
    nameInput.focus();
    return;
  }
  if (!isEditing && !isWholeNumber(quantity)) {
    showMessage('Starting quantity must be a whole number of 0 or more');
    quantityInput.focus();
    return;
  }
  if (!isWholeNumber(lowStock)) {
    showMessage('Low-stock level must be a whole number of 0 or more');
    lowStockInput.focus();
    return;
  }

  const body = {
    name,
    description: descriptionInput.value.trim(),
    category_id: categorySelect.value === '' ? null : Number(categorySelect.value),
    low_stock_level: Number(lowStock),
  };
  if (!isEditing) {
    body.quantity = Number(quantity);
  }

  setLoading(saveButton, true, 'Saving...');

  try {
    const { product } = isEditing
      ? await api.put(`/products/${encodeURIComponent(productId)}`, body)
      : await api.post('/products', body);

    const saved = isEditing ? 'updated' : 'added';
    window.location.href = `product-details.html?id=${product.id}&saved=${saved}`;
  } catch (error) {
    showMessage(error.message);
    setLoading(saveButton, false);
  }
});

setUpForm();