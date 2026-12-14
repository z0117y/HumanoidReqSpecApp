import { supabase } from '../supabaseClient';

export function formatProfileOption(u) {
  const displayName = u.username || (u.email ? u.email.split('@')[0] : 'User');
  return `${displayName} (${u.email})`;
}

/**
 * Queries up to 8 registered profiles matching a search query (>= 2 chars).
 * Uses the privacy-preserving `search_profiles` RPC when installed, with
 * a filtered fallback query for pre-migration local environments.
 */
export async function searchRegisteredProfiles(query) {
  const cleaned = (query || '').trim();
  if (cleaned.length < 2) return [];

  try {
    const { data: rpcData, error: rpcErr } = await supabase.rpc('search_profiles', {
      search_term: cleaned
    });
    if (!rpcErr && Array.isArray(rpcData)) {
      return rpcData.slice(0, 8);
    }
  } catch {
    // Fallback below if RPC is not deployed yet
  }

  try {
    const safeTerm = cleaned.replace(/[,%()]/g, '');
    if (safeTerm.length < 2) return [];
    const { data, error } = await supabase
      .from('profiles')
      .select('id, username, email')
      .or(`email.ilike.%${safeTerm}%,username.ilike.%${safeTerm}%`)
      .limit(8);
    if (!error && Array.isArray(data)) {
      return data;
    }
  } catch (err) {
    console.error('Error searching profiles:', err);
  }
  return [];
}

/**
 * Resolves exact email -> profile UUID mappings for project_members insertion.
 */
export async function resolveProfileIdsByEmails(emails) {
  const cleanEmails = (emails || []).map(e => (e || '').trim()).filter(Boolean);
  if (cleanEmails.length === 0) return {};

  const map = {};
  try {
    const { data: rpcData, error: rpcErr } = await supabase.rpc('resolve_profile_ids_by_emails', {
      emails: cleanEmails
    });
    if (!rpcErr && Array.isArray(rpcData)) {
      rpcData.forEach(p => {
        if (p?.email && p?.id) map[p.email.toLowerCase()] = p.id;
      });
      return map;
    }
  } catch {
    // Fallback below
  }

  const { data: profilesData, error: profilesError } = await supabase
    .from('profiles')
    .select('id, email')
    .in('email', cleanEmails);

  if (profilesError) throw profilesError;
  (profilesData || []).forEach(p => {
    if (p?.email && p?.id) map[p.email.toLowerCase()] = p.id;
  });
  return map;
}

/**
 * Validates and resolves a single user input string into a registered team member,
 * rejecting unregistered names/emails instead of letting them be dropped silently.
 */
export async function resolveRegisteredTeamMember(rawInput, cachedSuggestions = []) {
  const val = (rawInput || '').trim();
  if (!val) return { member: null, error: null };

  // Extract email if input follows "username (email)" format
  const parenMatch = val.match(/\(([^)]+)\)$/);
  const extractedEmail = parenMatch ? parenMatch[1].trim().toLowerCase() : null;
  const valLower = val.toLowerCase();

  const matchInList = (list) => (list || []).find(u => {
    const uEmail = (u.email || '').toLowerCase();
    const uName = (u.username || '').toLowerCase();
    if (formatProfileOption(u).toLowerCase() === valLower) return true;
    if (extractedEmail && uEmail === extractedEmail) return true;
    if (uEmail === valLower || (uName && uName === valLower)) return true;
    return false;
  });

  let matched = matchInList(cachedSuggestions);
  if (!matched) {
    const query = extractedEmail || val;
    const remoteMatches = await searchRegisteredProfiles(query);
    matched = matchInList(remoteMatches);
  }

  if (!matched) {
    return {
      member: null,
      error: `No registered user found matching "${val}". Only registered users can be added to Project team.`
    };
  }

  return {
    member: {
      name: matched.username || matched.email.split('@')[0],
      email: matched.email
    },
    error: null
  };
}
