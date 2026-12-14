import { supabase } from '../supabaseClient';

/**
 * Returns HTTP headers with the active Supabase Bearer JWT attached.
 * Refreshes session automatically if needed before calling protected backend endpoints.
 */
export async function getAuthHeaders(extra = {}) {
  const headers = { ...extra };
  try {
    const { data: { session } } = await supabase.auth.getSession();
    let token = session?.access_token;

    if (!token) {
      const { data: refreshed } = await supabase.auth.refreshSession();
      token = refreshed?.session?.access_token;
    }

    if (token) {
      headers.Authorization = `Bearer ${token}`;
    }
  } catch (err) {
    console.warn('[authHeaders] Failed to retrieve Supabase session token:', err);
  }
  return headers;
}
