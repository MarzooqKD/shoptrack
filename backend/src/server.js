// server.js – the starting point of the ShopTrack API

// 1. Load the settings from .env into process.env (must come first)
require('dotenv').config();

// 2. Load the libraries and our database connection
const express = require('express');
const cors = require('cors');
const supabase = require('./db');

// 3. Create the app and read the port
const app = express();
const PORT = process.env.PORT || 5001;

// 4. Middleware: code that runs on every request before our routes
const allowedOrigins = (process.env.ALLOWED_ORIGINS || '')
  .split(',')
  .map((origin) => origin.trim())
  .filter(Boolean);

app.use(cors({ origin: allowedOrigins })); // allow our frontend to call the API
app.use(express.json());                   // read JSON sent in request bodies

// 5. Routes
// Health check: is the server running?
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', message: 'ShopTrack API is running' });
});

// Database check: can the server reach Supabase?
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

// 6. Any address we don't recognise
app.use((req, res) => {
  res.status(404).json({ error: 'Route not found' });
});

// 7. Any unexpected error: log it and send a safe message
app.use((err, req, res, next) => {
  console.error('Unexpected error:', err);
  res.status(500).json({ error: 'Something went wrong on the server' });
});

// 8. Start listening for requests
app.listen(PORT, () => {
  console.log(`ShopTrack API running on http://localhost:${PORT}`);
});