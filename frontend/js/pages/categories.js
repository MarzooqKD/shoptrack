// pages/categories.js – the categories page (categories.html)

const addForm = document.getElementById('add-category-form');
const newNameInput = document.getElementById('new-category-name');
const addButton = document.getElementById('add-category-button');
const loadingText = document.getElementById('categories-loading');
const countText = document.getElementById('categories-count');
const table = document.getElementById('categories-table');
const tableBody = document.getElementById('categories-body');
const emptyText = document.getElementById('categories-empty');

let categories = [];  // the categories currently shown
let editingId = null; // the id of the category being renamed, or null

// "1 product", "3 products"
function plural(count, word) {
  return count === 1 ? `1 ${word}` : `${count} ${word}s`;
}

// A normal row: name, product count, Rename and Delete buttons
function normalRow(category) {
  const name = escapeHtml(category.name);
  return `
    <tr>
      <td>${name}</td>
      <td>${plural(category.product_count, 'product')}</td>
      <td class="text-end text-nowrap">
        <button class="btn btn-sm btn-outline-secondary" type="button"
                data-action="rename" data-id="${category.id}">
          Rename<span class="visually-hidden"> ${name}</span>
        </button>
        <button class="btn btn-sm btn-outline-danger" type="button"
                data-action="delete" data-id="${category.id}">
          Delete<span class="visually-hidden"> ${name}</span>
        </button>
      </td>
    </tr>`;
}

// The row being renamed: a text box with Save and Cancel
function editingRow(category) {
  const name = escapeHtml(category.name);
  return `
    <tr>
      <td colspan="2">
        <label for="rename-input" class="visually-hidden">New name for ${name}</label>
        <input id="rename-input" class="form-control form-control-sm" value="${name}" maxlength="50">
      </td>
      <td class="text-end text-nowrap">
        <button class="btn btn-sm btn-success" type="button" data-action="save" data-id="${category.id}">
          Save
        </button>
        <button class="btn btn-sm btn-outline-secondary" type="button" data-action="cancel" data-id="${category.id}">
          Cancel
        </button>
      </td>
    </tr>`;
}

// Draw the whole table from the "categories" and "editingId" variables
function render() {
  const count = categories.length;

  table.hidden = count === 0;
  emptyText.hidden = count > 0;
  countText.textContent = count === 1 ? '1 category' : `${count} categories`;

  tableBody.innerHTML = categories
    .map((category) => (category.id === editingId ? editingRow(category) : normalRow(category)))
    .join('');

  // Put the cursor in the rename box, with the old name selected
  if (editingId !== null) {
    const input = document.getElementById('rename-input');
    input.focus();
    input.select();
  }
}

// Put the keyboard focus back on a category's Rename button
function focusRenameButton(categoryId) {
  tableBody.querySelector(`[data-action="rename"][data-id="${categoryId}"]`)?.focus();
}

// Stop renaming and go back to the normal row
function stopEditing() {
  const id = editingId;
  editingId = null;
  render();
  focusRenameButton(id);
}

// Load the categories from the backend
async function loadCategories() {
  clearMessage();
  try {
    const data = await api.get('/categories');
    categories = data.categories;
    editingId = null;
    render();
  } catch (error) {
    showMessage(error.message);
  } finally {
    loadingText.hidden = true;
  }
}

// ---------- Adding ----------

addForm.addEventListener('submit', async (event) => {
  event.preventDefault();
  clearMessage();

  const name = newNameInput.value.trim();
  if (!name) {
    showMessage('Please enter a category name');
    newNameInput.focus();
    return;
  }

  setLoading(addButton, true, 'Adding...');

  try {
    const { category } = await api.post('/categories', { name });
    addForm.reset();
    await loadCategories();
    showMessage(`Category "${category.name}" added`, 'success');
    newNameInput.focus();
  } catch (error) {
    showMessage(error.message);
  } finally {
    setLoading(addButton, false);
  }
});

// ---------- Renaming ----------

async function saveRename(category, saveButton) {
  const input = document.getElementById('rename-input');
  const newName = input.value.trim();

  if (!newName) {
    showMessage('Category name is required');
    input.focus();
    return;
  }

  // Nothing changed: just close the box
  if (newName === category.name) {
    stopEditing();
    return;
  }

  clearMessage();
  setLoading(saveButton, true, 'Saving...');

  try {
    await api.put(`/categories/${category.id}`, { name: newName });
    await loadCategories();
    showMessage(`Renamed "${category.name}" to "${newName}"`, 'success');
    focusRenameButton(category.id);
  } catch (error) {
    showMessage(error.message);
    setLoading(saveButton, false);
    input.focus();
  }
}

// ---------- Deleting ----------

async function deleteCategory(category, deleteButton) {
  const warning = category.product_count > 0
    ? `Delete "${category.name}"? Its ${plural(category.product_count, 'product')} will be kept, but become uncategorised.`
    : `Delete "${category.name}"?`;

  if (!window.confirm(warning)) return;

  clearMessage();
  deleteButton.disabled = true;

  try {
    const { message } = await api.delete(`/categories/${category.id}`);
    await loadCategories();
    showMessage(message, 'success');
  } catch (error) {
    showMessage(error.message);
    deleteButton.disabled = false;
  }
}

// ---------- One listener for every button in the table ----------

tableBody.addEventListener('click', async (event) => {
  const button = event.target.closest('[data-action]');
  if (!button) return;

  const category = categories.find((item) => item.id === Number(button.dataset.id));
  if (!category) return;

  const action = button.dataset.action;

  if (action === 'rename') {
    clearMessage();
    editingId = category.id;
    render();
  } else if (action === 'cancel') {
    stopEditing();
  } else if (action === 'save') {
    await saveRename(category, button);
  } else if (action === 'delete') {
    await deleteCategory(category, button);
  }
});

// Enter saves, Escape cancels, while typing in the rename box
tableBody.addEventListener('keydown', async (event) => {
  if (event.target.id !== 'rename-input') return;

  if (event.key === 'Enter') {
    event.preventDefault();
    const category = categories.find((item) => item.id === editingId);
    const saveButton = tableBody.querySelector('[data-action="save"]');
    await saveRename(category, saveButton);
  } else if (event.key === 'Escape') {
    stopEditing();
  }
});

// ---------- Start ----------

loadCategories();