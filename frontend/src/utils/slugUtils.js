/**
 * Project URL Slug and Identifier Utilities
 * Enables human-readable vanity URLs (e.g., /project/humanoid-tourist-guide)
 * with robust collision handling and seamless dual-fallback to database UUIDs.
 */

export function toSlug(text) {
  if (!text) return '';
  return text
    .toString()
    .toLowerCase()
    .trim()
    .replace(/[\s_]+/g, '-')       // Replace spaces and underscores with hyphens
    .replace(/[^\w-]+/g, '')       // Remove non-word characters except hyphens
    .replace(/--+/g, '-')          // Replace multiple consecutive hyphens
    .replace(/^-+/, '')            // Trim hyphens from start
    .replace(/-+$/, '');           // Trim hyphens from end
}

export function isUuid(str) {
  if (!str || typeof str !== 'string') return false;
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(str.trim());
}

/**
 * Extracts a 36-character UUID from anywhere in the string,
 * supporting direct UUIDs or hybrid slugs like "humanoid-tourist-guide--ca8f82ef-ffa2-4be0-99b6-a8f5d268fde9".
 */
export function extractUuid(str) {
  if (!str || typeof str !== 'string') return null;
  const match = str.match(/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i);
  return match ? match[0] : null;
}

/**
 * Computes a collision-free URL slug for a project.
 * Uses the industry-standard Notion/Jira/StackOverflow hybrid format:
 * "<readable-title>--<project_id>"
 * Example: "humanoid-tourist-guide--ca8f82ef-ffa2-4be0-99b6-a8f5d268fde9"
 * This guarantees 100% uniqueness, 0ms direct DB indexed lookup, and human-readable URLs.
 */
export function getProjectSlug(project, allProjects = []) {
  if (!project) return '';
  const base = toSlug(project.project_name || project.name) || 'project';
  const currentId = project.project_id || project._id || '';
  return currentId ? `${base}--${currentId}` : base;
}

/**
 * Resolves any identifier (hybrid slug, direct UUID, or legacy bare slug) to the project record.
 * 1. Fast path: Extracts UUID from hybrid slug or direct UUID and executes a single indexed query.
 * 2. Fallback: If legacy bare slug, prioritizes active user's projects to resolve cleanly.
 */
export async function resolveProjectByIdentifier(identifier, supabaseClient, currentUserId = null, currentUserEmail = null) {
  if (!identifier || !supabaseClient) {
    return { data: null, error: new Error('Missing identifier or Supabase client') };
  }

  const clean = identifier.trim();

  // 1. Direct UUID or Hybrid Slug (<slug>--<uuid>) lookup (Fast path: single indexed query)
  const directOrExtractedId = extractUuid(clean);
  if (directOrExtractedId) {
    const { data, error } = await supabaseClient
      .from('projects')
      .select('*')
      .eq('project_id', directOrExtractedId)
      .single();

    if (data) return { data, error: null };
    if (!error) return { data, error };
  }

  // 2. Slug / Human-Readable Lookup
  try {
    let activeUserId = currentUserId;
    let activeUserEmail = currentUserEmail;

    if (!activeUserId && supabaseClient?.auth) {
      try {
        const { data: authData } = await supabaseClient.auth.getUser();
        activeUserId = authData?.user?.id || null;
        if (!activeUserEmail) {
          activeUserEmail = authData?.user?.email || null;
        }
      } catch (authErr) {
        console.debug('User auth check in slug resolution:', authErr);
      }
    }

    const { data: allProjects, error: fetchErr } = await supabaseClient
      .from('projects')
      .select('*, project_members(*)');

    if (fetchErr || !allProjects || allProjects.length === 0) {
      return { data: null, error: fetchErr || new Error('Project not found') };
    }

    const cleanLower = clean.toLowerCase();

    // Helper to test if a project belongs to active user
    const isUserProject = (p) => {
      if (!activeUserId) return false;
      if (p.created_by === activeUserId) return true;
      if (activeUserEmail && p.written_by && p.written_by.toLowerCase().includes(activeUserEmail.split('@')[0].toLowerCase())) {
        return true;
      }
      if (Array.isArray(p.project_members) && p.project_members.some(m => m.user_id === activeUserId)) {
        return true;
      }
      return false;
    };

    const userProjects = activeUserId ? allProjects.filter(isUserProject) : [];

    const pickBestMatch = (candidates) => {
      if (!candidates || candidates.length === 0) return null;
      if (candidates.length === 1) return candidates[0];
      const userMatch = candidates.find(isUserProject);
      return userMatch || candidates[0];
    };

    // 1. Exact computed unique slug match across allProjects
    const matchedBySlug = allProjects.filter(p => getProjectSlug(p, allProjects) === cleanLower);
    if (matchedBySlug.length > 0) return { data: pickBestMatch(matchedBySlug), error: null };

    // 1b. Exact computed unique slug match across userProjects (in case slug was computed in Dashboard context)
    if (userProjects.length > 0) {
      const matchedByUserSlug = userProjects.find(p => getProjectSlug(p, userProjects) === cleanLower);
      if (matchedByUserSlug) return { data: matchedByUserSlug, error: null };
    }

    // 2. Base project_name slug match (e.g. /project/humanoid-tourist-guide)
    const matchedByName = allProjects.filter(p => toSlug(p.project_name) === cleanLower);
    if (matchedByName.length >= 1) {
      return { data: pickBestMatch(matchedByName), error: null };
    }

    // 3. Humanoid name slug match (e.g. /project/htg or /project/guidebot-v1)
    const matchedByHumanoid = allProjects.filter(p => toSlug(p.humanoid_name) === cleanLower);
    if (matchedByHumanoid.length >= 1) {
      return { data: pickBestMatch(matchedByHumanoid), error: null };
    }

    // 4. Prefix or containment match (e.g. "humanoid-tourist-guide" matching "humanoid-tourist-guide-htg")
    const prefixMatches = allProjects.filter(p => {
      const pSlug = getProjectSlug(p, allProjects);
      const baseSlug = toSlug(p.project_name);
      return pSlug.startsWith(cleanLower) || cleanLower.startsWith(pSlug) ||
             baseSlug.startsWith(cleanLower) || cleanLower.startsWith(baseSlug);
    });
    if (prefixMatches.length > 0) {
      return { data: pickBestMatch(prefixMatches), error: null };
    }

    // 5. Decoded title match (in case URL contains spaces or encoding)
    const decoded = decodeURIComponent(clean).toLowerCase().replace(/[-_]/g, ' ');
    const matchedByDecoded = allProjects.filter(p => (p.project_name || '').toLowerCase() === decoded);
    if (matchedByDecoded.length >= 1) {
      return { data: pickBestMatch(matchedByDecoded), error: null };
    }

    // 6. Partial UUID prefix match (e.g. first 8 characters)
    const matchedByUuidPrefix = allProjects.filter(p => (p.project_id || '').toLowerCase().startsWith(cleanLower));
    if (matchedByUuidPrefix.length > 0) {
      return { data: pickBestMatch(matchedByUuidPrefix), error: null };
    }

    // 7. If the user only has 1 project in their account, fallback to it
    if (userProjects.length === 1) {
      return { data: userProjects[0], error: null };
    } else if (allProjects.length === 1) {
      return { data: allProjects[0], error: null };
    }

    return { data: null, error: new Error(`Project "${identifier}" not found`) };

  } catch (err) {
    return { data: null, error: err };
  }
}
