// server.js – the starting point of the ShopTrack API

// 1. Load the settings from .env into process.env (must come first)
require('dotenv').config();

// NEW: stop straight away if the token secret is missing
if (!process.env.JWT_SECRET) {
  throw new Error('Missing JWT_SECRET in the .env file');
}

// 2. Load the libraries, our database connection and our routes
const express = require('express');
const cors = require('cors');
const supabase = require('./db');
const authRoutes = require('./routes/auth');
const categoryRoutes = require('./routes/categories'); // NEW
const productRoutes = require('./routes/products');  //New
const saleRoutes = require('./routes/sales'); // NEW
const dashboardRoutes = require('./routes/dashboard'); // NEW

// 3. Create the app and read the port
const app = express();
const PORT = process.env.PORT || 5001;

// 4. Middleware: code that runs on every request before our routes
const allowedOrigins = (process.env.ALLOWED_ORIGINS || '')
  .split(',')
  .map((origin) => origin.trim())
  .filter(Boolean);

app.use(cors({ origin: allowedOrigins }));
app.use(express.json());

// 5. Routes
app.get('/', (req, res) => {
  res.json({ message: 'Welcome to the ShopTrack API. Try /api/health' });
});

app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', message: 'ShopTrack API is running' });
});

app.get('/api/health/db', async (req, res) => {
  const { count, error } = await supabase
    .from('users')
    .select('*', { count: 'exact', head: true });

  if (error) {
    console.error('Database check failed:', error.message);
    return res.status(500).json({ error: 'Could not connect to the database' });
  }

  res.json({ status: 'ok', database: 'connected', users: count });
});

app.use('/api/auth', authRoutes); // NEW: register, login, me
app.use('/api/categories', categoryRoutes); // NEW
app.use('/api/products', productRoutes); // NEW
app.use('/api/sales', saleRoutes); // NEW
app.use('/api/dashboard', dashboardRoutes); // NEW

// 6. Any address we don't recognise
app.use((req, res) => {
  res.status(404).json({ error: 'Route not found' });
  app.use('/api/categories', categoryRoutes); // NEW
});

// 7. Any unexpected error: log it and send a safe message
app.use((err, req, res, next) => {
  // NEW: badly formatted JSON sent by the caller
  if (err.type === 'entity.parse.failed') {
    return res.status(400).json({ error: 'The data sent is not valid JSON' });
  }

  console.error('Unexpected error:', err);
  res.status(500).json({ error: 'Something went wrong on the server' });
});

// 8. Start listening for requests
app.listen(PORT, () => {
  console.log(`ShopTrack API running on http://localhost:${PORT}`);
});