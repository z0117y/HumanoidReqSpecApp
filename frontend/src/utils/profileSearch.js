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

export function matchRegisteredUser(rawInput, cachedSuggestions = []) {
  const val = (rawInput || '').trim();
  if (!val) return null;

  const parenMatch = val.match(/\(([^)]+)\)$/);
  const extractedEmail = parenMatch ? parenMatch[1].trim().toLowerCase() : null;
  const valLower = val.toLowerCase();

  return (cachedSuggestions || []).find(u => {
    const uEmail = (u.email || '').toLowerCase();
    const uName = (u.username || '').toLowerCase();
    if (formatProfileOption(u).toLowerCase() === valLower) return true;
    if (extractedEmail && uEmail === extractedEmail) return true;
    if (uEmail === valLower || (uName && uName === valLower)) return true;
    return false;
  }) || null;
}

/**
 * Resolves a single Writer/Reviewer input against registered profiles.
 * Verified registered users get `{ name, verified: true, email }`;
 * self-typed names that don't match an account get `{ name, verified: false, email: null }`.
 */
export async function resolveAuthorshipEntry(rawInput, cachedSuggestions = []) {
  const val = (rawInput || '').trim().replace(/,$/, '').trim();
  if (!val) return null;

  let matched = matchRegisteredUser(val, cachedSuggestions);
  if (!matched) {
    const parenMatch = val.match(/\(([^)]+)\)$/);
    const query = parenMatch ? parenMatch[1].trim() : val;
    const remoteMatches = await searchRegisteredProfiles(query);
    matched = matchRegisteredUser(val, remoteMatches);
  }

  if (matched) {
    return {
      name: matched.username || matched.email.split('@')[0],
      verified: true,
      email: matched.email
    };
  }

  return {
    name: val,
    verified: false,
    email: null
  };
}

/**
 * Parses comma-separated names and preserves any previously stored verification metadata.
 */
export function parseAuthorshipEntries(rawStr, savedEntries = null) {
  const names = (rawStr || '').split(', ').map(s => s.trim()).filter(Boolean);
  const savedByName = new Map();
  if (Array.isArray(savedEntries)) {
    savedEntries.forEach(item => {
      if (item?.name) savedByName.set(item.name.toLowerCase(), item);
    });
  }
  return names.map(name => {
    const hit = savedByName.get(name.toLowerCase());
    if (hit) {
      return {
        name: hit.name,
        verified: Boolean(hit.verified),
        email: hit.email || null
      };
    }
    return { name, verified: null, email: null };
  });
}

/**
 * Resolves any entries with unknown verification status against registered profiles.
 */
export async function verifyAuthorshipEntries(entries = []) {
  return Promise.all(
    (entries || []).map(async (entry) => {
      if (!entry?.name) return null;
      if (typeof entry.verified === 'boolean') return entry;
      return resolveAuthorshipEntry(entry.name);
    })
  ).then(list => list.filter(Boolean));
}

export function serializeAuthorshipNames(entries = []) {
  return (entries || []).map(e => (typeof e === 'string' ? e : e?.name)).filter(Boolean).join(', ');
}

/**
 * Validates and resolves a single user input string into a registered team member,
 * rejecting unregistered names/emails instead of letting them be dropped silently.
 */
export async function resolveRegisteredTeamMember(rawInput, cachedSuggestions = []) {
  const val = (rawInput || '').trim();
  if (!val) return { member: null, error: null };

  const parenMatch = val.match(/\(([^)]+)\)$/);
  const extractedEmail = parenMatch ? parenMatch[1].trim().toLowerCase() : null;

  let matched = matchRegisteredUser(val, cachedSuggestions);
  if (!matched) {
    const query = extractedEmail || val;
    const remoteMatches = await searchRegisteredProfiles(query);
    matched = matchRegisteredUser(val, remoteMatches);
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
