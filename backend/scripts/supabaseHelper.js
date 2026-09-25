const path = require('path');
const fs = require('fs');

// Attempt to load .env from frontend or backend
const frontendEnv = path.resolve(__dirname, '../../frontend/.env');
const backendEnv = path.resolve(__dirname, '../.env');
const rootEnv = path.resolve(__dirname, '../../.env');

if (fs.existsSync(frontendEnv)) {
  require('dotenv').config({ path: frontendEnv });
} else if (fs.existsSync(backendEnv)) {
  require('dotenv').config({ path: backendEnv });
} else if (fs.existsSync(rootEnv)) {
  require('dotenv').config({ path: rootEnv });
} else {
  require('dotenv').config();
}

let supabasePackage;
try {
  supabasePackage = require('@supabase/supabase-js');
} catch (e) {
  try {
    supabasePackage = require(path.resolve(__dirname, '../../frontend/node_modules/@supabase/supabase-js'));
  } catch (err) {
    console.error('Could not find @supabase/supabase-js package. Please run npm install in frontend or backend.');
    process.exit(1);
  }
}

const { createClient } = supabasePackage;

const SUPABASE_URL = process.env.VITE_SUPABASE_URL || process.env.SUPABASE_URL || 'https://your-project.supabase.co';
const SUPABASE_ANON_KEY = process.env.VITE_SUPABASE_ANON_KEY || process.env.SUPABASE_ANON_KEY || 'your-anon-key';

const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

const PROJECT_ID = process.env.SEED_PROJECT_ID || 'ca8f82ef-ffa2-4be0-99b6-a8f5d268fde9';

async function signInUser() {
  const email = process.env.SEED_USER_EMAIL || process.env.SUPABASE_USER_EMAIL;
  const password = process.env.SEED_USER_PASSWORD || process.env.SUPABASE_USER_PASSWORD;

  if (!email || !password) {
    console.warn('[SupabaseHelper] SEED_USER_EMAIL or SEED_USER_PASSWORD not provided in environment variables.');
    return { data: null, error: new Error('Missing credentials') };
  }

  const res = await supabase.auth.signInWithPassword({ email, password });
  if (res.error) {
    console.error('[SupabaseHelper] Sign-in failed:', res.error.message);
  } else {
    console.log('[SupabaseHelper] Signed in successfully as:', res.data.user?.email);
  }
  return res;
}

module.exports = {
  supabase,
  signInUser,
  PROJECT_ID,
  SUPABASE_URL
};
