// routes/sales.js – record a sale and view a sale

const express = require('express');
const supabase = require('../db');
const requireAuth = require('../middleware/auth');

const router = express.Router();

// Every route in this file needs a logged-in user
router.use(requireAuth);

const MAX_ITEMS = 50;
const MAX_ITEM_QUANTITY = 100000;
const MAX_NOTE_LENGTH = 200;

// Turn a value into a positive whole number, or null if it isn't one
function parsePositiveInteger(value) {
  const number = Number(value);
  return Number.isInteger(number) && number > 0 ? number : null;
}

// Find one of this user's sales with its items, ready to send back
async function findMySale(saleId, userId) {
  const { data, error } = await supabase
    .from('sales')
    .select('id, note, created_at, sale_items(product_id, quantity, products(name))')
    .eq('id', saleId)
    .eq('user_id', userId)
    .maybeSingle();

  if (error || !data) {
    return { sale: null, error };
  }

  const items = data.sale_items.map((item) => ({
    product_id: item.product_id,
    product_name: item.products?.name ?? 'Deleted product',
    quantity: item.quantity,
  }));

  const sale = {
    id: data.id,
    note: data.note,
    created_at: data.created_at,
    items,
    total_items: items.reduce((total, item) => total + item.quantity, 0),
  };

  return { sale, error: null };
}

// ---------------------------------------------
// POST /api/sales – record a sale
// Body: { "items": [{ "product_id": 7, "quantity": 2 }], "note": "optional" }
// ---------------------------------------------
router.post('/', async (req, res) => {
  const { items, note } = req.body || {};

  // 1. Check the list of items
  if (!Array.isArray(items) || items.length === 0) {
    return res.status(400).json({ error: 'Add at least one product to the sale' });
  }
  if (items.length > MAX_ITEMS) {
    return res.status(400).json({ error: `A sale can have at most ${MAX_ITEMS} products` });
  }

  const cleanItems = [];
  for (const item of items) {
    const productId = parsePositiveInteger(item?.product_id);
    const quantity = parsePositiveInteger(item?.quantity);

    if (!productId) {
      return res.status(400).json({ error: 'Every item needs a valid product' });
    }
    if (!quantity || quantity > MAX_ITEM_QUANTITY) {
      return res.status(400).json({ error: 'Every quantity must be a whole number above 0' });
    }
    cleanItems.push({ product_id: productId, quantity });
  }

  // 2. Check the note
  if (note !== undefined && note !== null && typeof note !== 'string') {
    return res.status(400).json({ error: 'Note must be text' });
  }
  const cleanNote = (note || '').trim();
  if (cleanNote.length > MAX_NOTE_LENGTH) {
    return res.status(400).json({ error: `Note must be ${MAX_NOTE_LENGTH} characters or fewer` });
  }

  // 3. Record the whole sale in one database transaction
  const { data: saleId, error } = await supabase.rpc('record_sale', {
    p_user_id: req.userId,
    p_items: cleanItems,
    p_note: cleanNote || null,
  });

  if (error) {
    const message = error.message || '';

    if (message.startsWith('NOT_ENOUGH_STOCK:')) {
      // Message looks like "NOT_ENOUGH_STOCK:2:Milo Tin 400g"
      const [, available, ...nameParts] = message.split(':');
      const productName = nameParts.join(':');
      const friendly = Number(available) === 0
        ? `${productName} is out of stock`
        : `Only ${available} left of ${productName}`;
      return res.status(409).json({ error: friendly });
    }

    if (message.startsWith('PRODUCT_NOT_FOUND:')) {
      return res.status(400).json({ error: 'One of the products in this sale was not found' });
    }

    console.error('Record sale failed:', message);
    return res.status(500).json({ error: 'Could not record the sale. Please try again' });
  }

  // 4. Send back the saved sale with its items
  const { sale, error: loadError } = await findMySale(saleId, req.userId);
  if (loadError || !sale) {
    console.error('Load new sale failed:', loadError?.message);
    return res.status(201).json({ sale: { id: saleId } });
  }

  res.status(201).json({ sale });
});

// ---------------------------------------------
// GET /api/sales/:id – one sale with its items
// ---------------------------------------------
router.get('/:id', async (req, res) => {
  const id = parsePositiveInteger(req.params.id);
  if (!id) {
    return res.status(400).json({ error: 'Invalid sale id' });
  }

  const { sale, error } = await findMySale(id, req.userId);

  if (error) {
    console.error('Get sale failed:', error.message);
    return res.status(500).json({ error: 'Could not load the sale. Please try again' });
  }
  if (!sale) {
    return res.status(404).json({ error: 'Sale not found' });
  }

  res.json({ sale });
});

module.exports = router;