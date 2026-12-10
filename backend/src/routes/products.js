// routes/products.js – products, restocking and stock history

const express = require('express');
const supabase = require('../db');
const requireAuth = require('../middleware/auth');

const router = express.Router();

// Every route in this file needs a logged-in user
router.use(requireAuth);

const MAX_NAME_LENGTH = 100;
const MAX_DESCRIPTION_LENGTH = 500;
const MAX_NOTE_LENGTH = 200;
const MAX_QUANTITY = 1000000;

// The columns we send back, plus the category's name from the linked table
const PRODUCT_FIELDS =
  'id, name, description, quantity, low_stock_level, category_id, created_at, updated_at, categories(name)';

// ---------- Helper functions ----------

// Turn the :id in the address into a whole number, or null if it isn't one
function parseId(value) {
  const id = Number(value);
  return Number.isInteger(id) && id > 0 ? id : null;
}

// Work out a product's stock status
function getStatus(product) {
  if (product.quantity === 0) return 'out_of_stock';
  if (product.quantity <= product.low_stock_level) return 'low_stock';
  return 'in_stock';
}

// Reshape a product row for the frontend
function formatProduct(row) {
  const { categories, ...product } = row;
  return {
    ...product,
    category_name: categories?.name ?? null,
    status: getStatus(product),
  };
}

// Read a whole number (0 or more) from the request.
// Returns { value } if it's fine, or { error } if it isn't.
function readWholeNumber(value, label) {
  const number = Number(value);
  if (value === null || value === '' || !Number.isInteger(number) || number < 0) {
    return { error: `${label} must be a whole number of 0 or more` };
  }
  if (number > MAX_QUANTITY) {
    return { error: `${label} is too large` };
  }
  return { value: number };
}

// Check that a category exists and belongs to this user
async function categoryBelongsToUser(categoryId, userId) {
  const { data } = await supabase
    .from('categories')
    .select('id')
    .eq('id', categoryId)
    .eq('user_id', userId)
    .maybeSingle();
  return Boolean(data);
}

// Check the product fields sent by the frontend.
// isNew = true when adding a product (name is required, defaults are filled in).
// Returns { fields } ready to save, or { error }.
async function checkProductFields(body, userId, isNew) {
  const fields = {};

  // Name: required when adding, optional when editing
  if (isNew || body.name !== undefined) {
    if (typeof body.name !== 'string' || body.name.trim() === '') {
      return { error: 'Product name is required' };
    }
    if (body.name.trim().length > MAX_NAME_LENGTH) {
      return { error: `Product name must be ${MAX_NAME_LENGTH} characters or fewer` };
    }
    fields.name = body.name.trim();
  }

  // Description: optional; empty means "no description"
  if (body.description !== undefined) {
    if (body.description !== null && typeof body.description !== 'string') {
      return { error: 'Description must be text' };
    }
    const description = (body.description || '').trim();
    if (description.length > MAX_DESCRIPTION_LENGTH) {
      return { error: `Description must be ${MAX_DESCRIPTION_LENGTH} characters or fewer` };
    }
    fields.description = description || null;
  }

  // Low-stock level: optional; defaults to 5 for a new product
  if (body.low_stock_level !== undefined) {
    const result = readWholeNumber(body.low_stock_level, 'Low-stock level');
    if (result.error) return { error: result.error };
    fields.low_stock_level = result.value;
  } else if (isNew) {
    fields.low_stock_level = 5;
  }

  // Category: optional; null or empty means "uncategorised"
  if (body.category_id !== undefined) {
    if (body.category_id === null || body.category_id === '') {
      fields.category_id = null;
    } else {
      const categoryId = parseId(body.category_id);
      if (!categoryId || !(await categoryBelongsToUser(categoryId, userId))) {
        return { error: 'Category not found' };
      }
      fields.category_id = categoryId;
    }
  }

  // Starting quantity: only when adding; defaults to 0
  if (isNew) {
    if (body.quantity !== undefined) {
      const result = readWholeNumber(body.quantity, 'Quantity');
      if (result.error) return { error: result.error };
      fields.quantity = result.value;
    } else {
      fields.quantity = 0;
    }
  }

  return { fields };
}

// Find one of this user's products, or null
async function findMyProduct(productId, userId) {
  const { data, error } = await supabase
    .from('products')
    .select(PRODUCT_FIELDS)
    .eq('id', productId)
    .eq('user_id', userId)
    .maybeSingle();
  return { product: data, error };
}

// ---------------------------------------------
// GET /api/products – list my products
// Optional: ?search=milo  ?category_id=3  ?category_id=none  ?low_stock=true
// ---------------------------------------------
router.get('/', async (req, res) => {
  const { search, category_id, low_stock } = req.query;

  let query = supabase
    .from('products')
    .select(PRODUCT_FIELDS)
    .eq('user_id', req.userId)
    .order('name');

  // Search by name, ignoring capital letters
  if (typeof search === 'string' && search.trim() !== '') {
    // Treat % and _ as normal letters, not search wildcards
    const safeSearch = search.trim().replace(/[%_\\]/g, '\\$&');
    query = query.ilike('name', `%${safeSearch}%`);
  }

  // Filter by category
  if (category_id === 'none') {
    query = query.is('category_id', null);
  } else if (category_id !== undefined) {
    const categoryId = parseId(category_id);
    if (!categoryId) {
      return res.status(400).json({ error: 'Invalid category id' });
    }
    query = query.eq('category_id', categoryId);
  }

  const { data, error } = await query;

  if (error) {
    console.error('List products failed:', error.message);
    return res.status(500).json({ error: 'Could not load products. Please try again' });
  }

  let products = data.map(formatProduct);

  // Low stock only: compare each product with its own low-stock level
  if (low_stock === 'true') {
    products = products.filter((product) => product.status !== 'in_stock');
  }

  res.json({ products });
});

// ---------------------------------------------
// GET /api/products/:id – get one product
// ---------------------------------------------
router.get('/:id', async (req, res) => {
  const id = parseId(req.params.id);
  if (!id) {
    return res.status(400).json({ error: 'Invalid product id' });
  }

  const { product, error } = await findMyProduct(id, req.userId);

  if (error) {
    console.error('Get product failed:', error.message);
    return res.status(500).json({ error: 'Could not load the product. Please try again' });
  }
  if (!product) {
    return res.status(404).json({ error: 'Product not found' });
  }

  res.json({ product: formatProduct(product) });
});

// ---------------------------------------------
// POST /api/products – add a product
// ---------------------------------------------
router.post('/', async (req, res) => {
  const { fields, error: fieldError } = await checkProductFields(req.body || {}, req.userId, true);
  if (fieldError) {
    return res.status(400).json({ error: fieldError });
  }

  const { data: product, error } = await supabase
    .from('products')
    .insert({ ...fields, user_id: req.userId })
    .select(PRODUCT_FIELDS)
    .single();

  if (error) {
    console.error('Add product failed:', error.message);
    return res.status(500).json({ error: 'Could not add the product. Please try again' });
  }

  // Record the starting stock in the history
  if (product.quantity > 0) {
    const { error: movementError } = await supabase.from('stock_movements').insert({
      product_id: product.id,
      user_id: req.userId,
      type: 'restock',
      quantity_change: product.quantity,
      note: 'Opening stock',
    });
    if (movementError) {
      console.error('Opening stock history failed:', movementError.message);
    }
  }

  res.status(201).json({ product: formatProduct(product) });
});

// ---------------------------------------------
// PUT /api/products/:id – edit a product's details (not its quantity)
// ---------------------------------------------
router.put('/:id', async (req, res) => {
  const id = parseId(req.params.id);
  if (!id) {
    return res.status(400).json({ error: 'Invalid product id' });
  }

  const body = req.body || {};

  if (body.quantity !== undefined) {
    return res.status(400).json({
      error: 'Quantity cannot be edited directly. Use restock to add stock, or record a sale',
    });
  }

  const { fields, error: fieldError } = await checkProductFields(body, req.userId, false);
  if (fieldError) {
    return res.status(400).json({ error: fieldError });
  }
  if (Object.keys(fields).length === 0) {
    return res.status(400).json({ error: 'Nothing to update' });
  }

  const { data: product, error } = await supabase
    .from('products')
    .update({ ...fields, updated_at: new Date().toISOString() })
    .eq('id', id)
    .eq('user_id', req.userId)
    .select(PRODUCT_FIELDS)
    .maybeSingle();

  if (error) {
    console.error('Edit product failed:', error.message);
    return res.status(500).json({ error: 'Could not update the product. Please try again' });
  }
  if (!product) {
    return res.status(404).json({ error: 'Product not found' });
  }

  res.json({ product: formatProduct(product) });
});

// ---------------------------------------------
// DELETE /api/products/:id – delete a product that has never been sold
// ---------------------------------------------
router.delete('/:id', async (req, res) => {
  const id = parseId(req.params.id);
  if (!id) {
    return res.status(400).json({ error: 'Invalid product id' });
  }

  const { data: deleted, error } = await supabase
    .from('products')
    .delete()
    .eq('id', id)
    .eq('user_id', req.userId)
    .select('id, name')
    .maybeSingle();

  if (error) {
    // 23503 = the product appears in a sale, so the database refuses
    if (error.code === '23503') {
      return res.status(409).json({
        error: 'This product has sales records and cannot be deleted',
      });
    }
    console.error('Delete product failed:', error.message);
    return res.status(500).json({ error: 'Could not delete the product. Please try again' });
  }
  if (!deleted) {
    return res.status(404).json({ error: 'Product not found' });
  }

  res.json({ message: `Product "${deleted.name}" deleted` });
});

// ---------------------------------------------
// POST /api/products/:id/restock – add new stock
// ---------------------------------------------
router.post('/:id/restock', async (req, res) => {
  const id = parseId(req.params.id);
  if (!id) {
    return res.status(400).json({ error: 'Invalid product id' });
  }

  const { quantity, note } = req.body || {};

  // Quantity: a whole number above 0
  const result = readWholeNumber(quantity, 'Quantity');
  if (result.error || result.value === 0) {
    return res.status(400).json({ error: 'Quantity must be a whole number above 0' });
  }
  const addedQuantity = result.value;

  // Note: optional
  if (note !== undefined && note !== null && typeof note !== 'string') {
    return res.status(400).json({ error: 'Note must be text' });
  }
  const cleanNote = (note || '').trim();
  if (cleanNote.length > MAX_NOTE_LENGTH) {
    return res.status(400).json({ error: `Note must be ${MAX_NOTE_LENGTH} characters or fewer` });
  }

  // 1. Find the product and its current quantity
  const { product, error: findError } = await findMyProduct(id, req.userId);
  if (findError) {
    console.error('Restock lookup failed:', findError.message);
    return res.status(500).json({ error: 'Could not restock. Please try again' });
  }
  if (!product) {
    return res.status(404).json({ error: 'Product not found' });
  }

  const newQuantity = product.quantity + addedQuantity;
  if (newQuantity > MAX_QUANTITY) {
    return res.status(400).json({ error: 'That would make the stock too large' });
  }

  // 2. Save the new quantity, but only if nobody changed it since we read it
  const { data: updated, error: updateError } = await supabase
    .from('products')
    .update({ quantity: newQuantity, updated_at: new Date().toISOString() })
    .eq('id', id)
    .eq('user_id', req.userId)
    .eq('quantity', product.quantity)
    .select(PRODUCT_FIELDS)
    .maybeSingle();

  if (updateError) {
    console.error('Restock update failed:', updateError.message);
    return res.status(500).json({ error: 'Could not restock. Please try again' });
  }
  if (!updated) {
    return res.status(409).json({ error: 'The stock changed while saving. Please try again' });
  }

  // 3. Record it in the stock history
  const { error: movementError } = await supabase.from('stock_movements').insert({
    product_id: id,
    user_id: req.userId,
    type: 'restock',
    quantity_change: addedQuantity,
    note: cleanNote || null,
  });
  if (movementError) {
    console.error('Restock history failed:', movementError.message);
  }

  res.json({ product: formatProduct(updated) });
});

// ---------------------------------------------
// GET /api/products/:id/history – stock history, newest first
// ---------------------------------------------
router.get('/:id/history', async (req, res) => {
  const id = parseId(req.params.id);
  if (!id) {
    return res.status(400).json({ error: 'Invalid product id' });
  }

  // Make sure the product is mine before showing its history
  const { product, error: findError } = await findMyProduct(id, req.userId);
  if (findError) {
    console.error('History lookup failed:', findError.message);
    return res.status(500).json({ error: 'Could not load the history. Please try again' });
  }
  if (!product) {
    return res.status(404).json({ error: 'Product not found' });
  }

  const { data: history, error } = await supabase
    .from('stock_movements')
    .select('id, type, quantity_change, note, created_at')
    .eq('product_id', id)
    .order('created_at', { ascending: false })
    .limit(200);

  if (error) {
    console.error('Load history failed:', error.message);
    return res.status(500).json({ error: 'Could not load the history. Please try again' });
  }

  res.json({ product: formatProduct(product), history });
});

module.exports = router;