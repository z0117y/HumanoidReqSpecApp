import { createClient } from '@supabase/supabase-js';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL || '';
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY || '';

if (!supabaseUrl || !supabaseAnonKey) {
  console.warn('⚠️ Supabase credentials missing from .env file.');
}

export const supabase = createClient(supabaseUrl, supabaseAnonKey);

// Expose to window for testing & debugging in browser DevTools console
if (typeof window !== 'undefined') {
  window.supabase = supabase;
}
