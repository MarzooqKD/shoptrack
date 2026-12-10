// routes/categories.js – list, add, rename and delete product categories

const express = require('express');
const supabase = require('../db');
const requireAuth = require('../middleware/auth');

const router = express.Router();

// Every route in this file needs a logged-in user
router.use(requireAuth);

const MAX_NAME_LENGTH = 50;

// Turn the :id in the address into a whole number, or null if it isn't one
function parseId(value) {
  const id = Number(value);
  return Number.isInteger(id) && id > 0 ? id : null;
}

// Check a category name. Returns an error message, or null if it's fine.
function checkName(name) {
  if (typeof name !== 'string' || name.trim() === '') {
    return 'Category name is required';
  }
  if (name.trim().length > MAX_NAME_LENGTH) {
    return `Category name must be ${MAX_NAME_LENGTH} characters or fewer`;
  }
  return null;
}

// ---------------------------------------------
// GET /api/categories – list my categories with product counts
// ---------------------------------------------
router.get('/', async (req, res) => {
  const { data, error } = await supabase
    .from('categories')
    .select('id, name, created_at, products(count)')
    .eq('user_id', req.userId)
    .order('name');

  if (error) {
    console.error('List categories failed:', error.message);
    return res.status(500).json({ error: 'Could not load categories. Please try again' });
  }

  // Supabase gives products: [{ count: 3 }]. Turn it into product_count: 3
  const categories = data.map(({ products, ...category }) => ({
    ...category,
    product_count: products[0]?.count ?? 0,
  }));

  res.json({ categories });
});

// ---------------------------------------------
// POST /api/categories – add a category
// ---------------------------------------------
router.post('/', async (req, res) => {
  const { name } = req.body || {};

  const nameProblem = checkName(name);
  if (nameProblem) {
    return res.status(400).json({ error: nameProblem });
  }

  const cleanName = name.trim();

  const { data: category, error } = await supabase
    .from('categories')
    .insert({ user_id: req.userId, name: cleanName })
    .select('id, name, created_at')
    .single();

  if (error) {
    if (error.code === '23505') {
      return res.status(409).json({ error: `You already have a category called "${cleanName}"` });
    }
    console.error('Add category failed:', error.message);
    return res.status(500).json({ error: 'Could not add the category. Please try again' });
  }

  res.status(201).json({ category: { ...category, product_count: 0 } });
});

// ---------------------------------------------
// PUT /api/categories/:id – rename a category
// ---------------------------------------------
router.put('/:id', async (req, res) => {
  const id = parseId(req.params.id);
  if (!id) {
    return res.status(400).json({ error: 'Invalid category id' });
  }

  const { name } = req.body || {};
  const nameProblem = checkName(name);
  if (nameProblem) {
    return res.status(400).json({ error: nameProblem });
  }

  const cleanName = name.trim();

  const { data: category, error } = await supabase
    .from('categories')
    .update({ name: cleanName })
    .eq('id', id)
    .eq('user_id', req.userId) // only if it's mine
    .select('id, name, created_at')
    .maybeSingle();

  if (error) {
    if (error.code === '23505') {
      return res.status(409).json({ error: `You already have a category called "${cleanName}"` });
    }
    console.error('Rename category failed:', error.message);
    return res.status(500).json({ error: 'Could not rename the category. Please try again' });
  }
  if (!category) {
    return res.status(404).json({ error: 'Category not found' });
  }

  res.json({ category });
});

// ---------------------------------------------
// DELETE /api/categories/:id – delete a category
// ---------------------------------------------
router.delete('/:id', async (req, res) => {
  const id = parseId(req.params.id);
  if (!id) { 
    return res.status(400).json({ error: 'Invalid category id' });
  }

  const { data: deleted, error } = await supabase
    .from('categories')
    .delete()
    .eq('id', id)
    .eq('user_id', req.userId) // only if it's mine
    .select('id, name')
    .maybeSingle();

  if (error) {
    console.error('Delete category failed:', error.message);
    return res.status(500).json({ error: 'Could not delete the category. Please try again' });
  }
  if (!deleted) {
    return res.status(404).json({ error: 'Category not found' });
  }

  res.json({ message: `Category "${deleted.name}" deleted. Its products are now uncategorised` });
});

module.exports = router;