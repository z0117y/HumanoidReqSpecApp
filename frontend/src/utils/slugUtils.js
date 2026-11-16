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
    .replace(/[^\w\-]+/g, '')      // Remove non-word characters except hyphens
    .replace(/\-\-+/g, '-')        // Replace multiple consecutive hyphens
    .replace(/^-+/, '')            // Trim hyphens from start
    .replace(/-+$/, '');           // Trim hyphens from end
}

export function isUuid(str) {
  if (!str || typeof str !== 'string') return false;
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(str.trim());
}

/**
 * Computes a collision-free URL slug for a project.
 * If another project has the same base title, appends humanoid_name or short UUID.
 */
export function getProjectSlug(project, allProjects = []) {
  if (!project) return '';
  const base = toSlug(project.project_name || project.name) || 'project';
  const currentId = project.project_id || project._id || '';

  if (!Array.isArray(allProjects) || allProjects.length <= 1) {
    return base;
  }

  // Check if multiple projects share the exact same base slug
  const sameNameProjects = allProjects.filter(p => {
    const pId = p.project_id || p._id || '';
    if (pId === currentId) return false;
    const pSlug = toSlug(p.project_name || p.name);
    return pSlug === base;
  });

  if (sameNameProjects.length === 0) {
    return base;
  }

  // Duplicate detected: attempt to differentiate with humanoid model name
  const humanoid = project.humanoid_name || project.humanoidName || '';
  if (humanoid) {
    const humanoidSlug = toSlug(humanoid);
    const combined = `${base}-${humanoidSlug}`;
    const sameCombined = allProjects.filter(p => {
      const pId = p.project_id || p._id || '';
      if (pId === currentId) return false;
      const otherHumanoid = p.humanoid_name || p.humanoidName || '';
      return `${toSlug(p.project_name || p.name)}-${toSlug(otherHumanoid)}` === combined;
    });

    if (sameCombined.length === 0) {
      return combined;
    }
  }

  // Secondary fallback: append first 4 characters of UUID
  const shortId = currentId ? currentId.replace(/-/g, '').slice(0, 4) : '';
  return shortId ? `${base}-${shortId}` : base;
}

/**
 * Resolves any identifier (UUID or human-readable slug) to the project record.
 * 1. Checks direct UUID match.
 * 2. If slug or name, checks computed unique slugs across user's projects.
 * 3. Falls back to project_name ilike lookup.
 */
export async function resolveProjectByIdentifier(identifier, supabaseClient) {
  if (!identifier || !supabaseClient) {
    return { data: null, error: new Error('Missing identifier or Supabase client') };
  }

  const clean = identifier.trim();

  // 1. Direct UUID lookup (Fast path: single indexed query)
  if (isUuid(clean)) {
    const { data, error } = await supabaseClient
      .from('projects')
      .select('*')
      .eq('project_id', clean)
      .single();

    return { data, error };
  }

  // 2. Slug / Human-Readable Lookup
  try {
    const { data: allProjects, error: fetchErr } = await supabaseClient
      .from('projects')
      .select('*');

    if (fetchErr || !allProjects || allProjects.length === 0) {
      return { data: null, error: fetchErr || new Error('Project not found') };
    }

    const cleanLower = clean.toLowerCase();

    // 1. Exact computed unique slug match
    const matchedBySlug = allProjects.find(p => getProjectSlug(p, allProjects) === cleanLower);
    if (matchedBySlug) return { data: matchedBySlug, error: null };

    // 2. Base project_name slug match (e.g. /project/humanoid-tourist-guide)
    const matchedByName = allProjects.filter(p => toSlug(p.project_name) === cleanLower);
    if (matchedByName.length >= 1) {
      return { data: matchedByName[0], error: null };
    }

    // 3. Humanoid name slug match (e.g. /project/htg or /project/guidebot-v1)
    const matchedByHumanoid = allProjects.filter(p => toSlug(p.humanoid_name) === cleanLower);
    if (matchedByHumanoid.length >= 1) {
      return { data: matchedByHumanoid[0], error: null };
    }

    // 4. Prefix or containment match (e.g. "humanoid-tourist-guide" matching "humanoid-tourist-guide-guidebot-v1")
    const matchedByPrefix = allProjects.find(p => {
      const pSlug = getProjectSlug(p, allProjects);
      const baseSlug = toSlug(p.project_name);
      return pSlug.startsWith(cleanLower) || cleanLower.startsWith(pSlug) ||
             baseSlug.startsWith(cleanLower) || cleanLower.startsWith(baseSlug);
    });
    if (matchedByPrefix) return { data: matchedByPrefix, error: null };

    // 5. Decoded title match (in case URL contains spaces or encoding)
    const decoded = decodeURIComponent(clean).toLowerCase().replace(/[\-_]/g, ' ');
    const matchedByDecoded = allProjects.filter(p => (p.project_name || '').toLowerCase() === decoded);
    if (matchedByDecoded.length >= 1) return { data: matchedByDecoded[0], error: null };

    // 6. Partial UUID prefix match (e.g. first 8 characters)
    const matchedByUuidPrefix = allProjects.find(p => (p.project_id || '').toLowerCase().startsWith(cleanLower));
    if (matchedByUuidPrefix) return { data: matchedByUuidPrefix, error: null };

    // 7. If the user only has 1 project in their account, fallback to it
    if (allProjects.length === 1) {
      return { data: allProjects[0], error: null };
    }

    return { data: null, error: new Error(`Project "${identifier}" not found`) };

  } catch (err) {
    return { data: null, error: err };
  }
}
