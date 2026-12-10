// routes/dashboard.js – the shop summary for the dashboard page

const express = require('express');
const supabase = require('../db');
const requireAuth = require('../middleware/auth');

const router = express.Router();

router.use(requireAuth);

// ---------------------------------------------
// GET /api/dashboard – everything the dashboard needs
// ---------------------------------------------
router.get('/', async (req, res) => {
  const { data, error } = await supabase.rpc('dashboard_summary', {
    p_user_id: req.userId,
  });

  if (error) {
    console.error('Dashboard failed:', error.message);
    return res.status(500).json({ error: 'Could not load the dashboard. Please try again' });
  }

  res.json(data);
});

module.exports = router;