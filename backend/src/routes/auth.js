// routes/auth.js – register, log in, and get the logged-in user

const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const supabase = require('../db');
const requireAuth = require('../middleware/auth');

const router = express.Router();

const SALT_ROUNDS = 10;
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PUBLIC_USER_FIELDS = 'id, full_name, shop_name, email, created_at';

// True only for text that isn't empty or just spaces
function isFilled(value) {
  return typeof value === 'string' && value.trim() !== '';
}

// Create a login token that lasts 7 days
function createToken(userId) {
  return jwt.sign({ userId }, process.env.JWT_SECRET, { expiresIn: '7d' });
}

// ---------------------------------------------
// POST /api/auth/register – create a new account
// ---------------------------------------------
router.post('/register', async (req, res) => {
  const { full_name, shop_name, email, password } = req.body || {};

  // 1. Check every field
  if (!isFilled(full_name) || !isFilled(shop_name) || !isFilled(email) || !isFilled(password)) {
    return res.status(400).json({ error: 'Full name, shop name, email and password are all required' });
  }

  const cleanEmail = email.trim().toLowerCase();

  if (!EMAIL_PATTERN.test(cleanEmail)) {
    return res.status(400).json({ error: 'Please enter a valid email address' });
  }
  if (password.length < 8) {
    return res.status(400).json({ error: 'Password must be at least 8 characters' });
  }
  if (password.length > 72) {
    return res.status(400).json({ error: 'Password must be 72 characters or fewer' });
  }

  // 2. Make sure the email isn't already used
  const { data: existingUser, error: findError } = await supabase
    .from('users')
    .select('id')
    .eq('email', cleanEmail)
    .maybeSingle();

  if (findError) {
    console.error('Register lookup failed:', findError.message);
    return res.status(500).json({ error: 'Could not create the account. Please try again' });
  }
  if (existingUser) {
    return res.status(409).json({ error: 'An account with this email already exists' });
  }

  // 3. Hash the password
  const password_hash = await bcrypt.hash(password, SALT_ROUNDS);

  // 4. Save the new user
  const { data: user, error: insertError } = await supabase
    .from('users')
    .insert({
      full_name: full_name.trim(),
      shop_name: shop_name.trim(),
      email: cleanEmail,
      password_hash,
    })
    .select(PUBLIC_USER_FIELDS)
    .single();

  if (insertError) {
    // 23505 = the database's "unique" rule blocked a duplicate email
    if (insertError.code === '23505') {
      return res.status(409).json({ error: 'An account with this email already exists' });
    }
    console.error('Register insert failed:', insertError.message);
    return res.status(500).json({ error: 'Could not create the account. Please try again' });
  }

  // 5. Log them in straight away
  res.status(201).json({ token: createToken(user.id), user });
});

// ---------------------------------------------
// POST /api/auth/login – log in with email and password
// ---------------------------------------------
router.post('/login', async (req, res) => {
  const { email, password } = req.body || {};

  if (!isFilled(email) || !isFilled(password)) {
    return res.status(400).json({ error: 'Email and password are required' });
  }

  // 1. Find the user, including the hash so we can compare
  const { data: user, error } = await supabase
    .from('users')
    .select(`${PUBLIC_USER_FIELDS}, password_hash`)
    .eq('email', email.trim().toLowerCase())
    .maybeSingle();

  if (error) {
    console.error('Login lookup failed:', error.message);
    return res.status(500).json({ error: 'Could not log in. Please try again' });
  }

  // 2. Same message for "no such email" and "wrong password"
  const wrongDetails = 'Incorrect email or password';
  if (!user) {
    return res.status(401).json({ error: wrongDetails });
  }

  const passwordMatches = await bcrypt.compare(password, user.password_hash);
  if (!passwordMatches) {
    return res.status(401).json({ error: wrongDetails });
  }

  // 3. Never send the hash back
  const { password_hash, ...publicUser } = user;

  res.json({ token: createToken(user.id), user: publicUser });
});

// ---------------------------------------------
// GET /api/auth/me – who is logged in? (protected)
// ---------------------------------------------
router.get('/me', requireAuth, async (req, res) => {
  const { data: user, error } = await supabase
    .from('users')
    .select(PUBLIC_USER_FIELDS)
    .eq('id', req.userId)
    .maybeSingle();

  if (error) {
    console.error('Get current user failed:', error.message);
    return res.status(500).json({ error: 'Could not load your account. Please try again' });
  }
  if (!user) {
    return res.status(404).json({ error: 'Account not found' });
  }

  res.json({ user });
});

module.exports = router;