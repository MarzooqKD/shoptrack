// db.js – creates one connection to Supabase that the whole app shares

const { createClient } = require('@supabase/supabase-js');

const supabaseUrl = process.env.SUPABASE_URL;
const supabaseKey = process.env.SUPABASE_SERVICE_KEY;

// Stop immediately with a clear message if a setting is missing
if (!supabaseUrl || !supabaseKey) {
  throw new Error('Missing SUPABASE_URL or SUPABASE_SERVICE_KEY in the .env file');
}

const supabase = createClient(supabaseUrl, supabaseKey, {
  auth: {
    persistSession: false,   // a server doesn't keep a logged-in session
    autoRefreshToken: false,
  },
});

module.exports = supabase;