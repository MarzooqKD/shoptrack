// routes/sales.js – record a sale, list sales by day, and view one sale

const express = require('express');
const supabase = require('../db');
const requireAuth = require('../middleware/auth');

const router = express.Router();

// Every route in this file needs a logged-in user
router.use(requireAuth);

const MAX_ITEMS = 50;
const MAX_ITEM_QUANTITY = 100000;
const MAX_NOTE_LENGTH = 200;

// The columns we load for a sale, including each item's product name
const SALE_FIELDS = 'id, note, created_at, sale_items(product_id, quantity, products(name))';

// Turn a value into a positive whole number, or null if it isn't one
function parsePositiveInteger(value) {
  const number = Number(value);
  return Number.isInteger(number) && number > 0 ? number : null;
}

// Today's date as "YYYY-MM-DD" (Ghana uses UTC, so this is Ghana's date too)
function todayDate() {
  return new Date().toISOString().slice(0, 10);
}

// True only for a real date written as "YYYY-MM-DD"
function isValidDate(text) {
  if (typeof text !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(text)) {
    return false;
  }
  const date = new Date(`${text}T00:00:00Z`);
  // Rejects dates that don't exist, like 2026-02-30
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === text;
}

// Reshape a sale row for the frontend
function formatSale(row) {
  const items = row.sale_items.map((item) => ({
    product_id: item.product_id,
    product_name: item.products?.name ?? 'Deleted product',
    quantity: item.quantity,
  }));

  return {
    id: row.id,
    note: row.note,
    created_at: row.created_at,
    items,
    total_items: items.reduce((total, item) => total + item.quantity, 0),
  };
}

// Find one of this user's sales, ready to send back
async function findMySale(saleId, userId) {
  const { data, error } = await supabase
    .from('sales')
    .select(SALE_FIELDS)
    .eq('id', saleId)
    .eq('user_id', userId)
    .maybeSingle();

  if (error || !data) {
    return { sale: null, error };
  }
  return { sale: formatSale(data), error: null };
}

// ---------------------------------------------
// GET /api/sales – the sales for one day
// Optional: ?date=2026-12-10 (default: today)
// ---------------------------------------------
router.get('/', async (req, res) => {
  const date = req.query.date ?? todayDate();

  if (!isValidDate(date)) {
    return res.status(400).json({ error: 'Date must be a real date written as YYYY-MM-DD' });
  }

  // From midnight at the start of the day, up to (not including) midnight of the next day
  const start = new Date(`${date}T00:00:00Z`);
  const end = new Date(start);
  end.setUTCDate(end.getUTCDate() + 1);

  const { data, error } = await supabase
    .from('sales')
    .select(SALE_FIELDS)
    .eq('user_id', req.userId)
    .gte('created_at', start.toISOString())
    .lt('created_at', end.toISOString())
    .order('created_at', { ascending: false });

  if (error) {
    console.error('List sales failed:', error.message);
    return res.status(500).json({ error: 'Could not load sales. Please try again' });
  }

  const sales = data.map(formatSale);

  res.json({
    date,
    sales,
    total_sales: sales.length,
    total_items: sales.reduce((total, sale) => total + sale.total_items, 0),
  });
});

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
      // Message looks like "PRODUCT_NOT_FOUND:8"
      const productId = message.split(':')[1];
      return res.status(400).json({ error: `Product ${productId} was not found in your shop` });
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