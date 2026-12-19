/**
 * ============================================================================
 * Version Diff & Change Tracking Engine
 * ============================================================================
 * Provides deterministic and structural diffing between project specification
 * version baselines conforming to ISO/IEC/IEEE 29148.
 * ============================================================================
 */

import { standardTableSkeletons } from './standardTableSkeletons.js';

/**
 * Creates a lightweight snapshot of the current specification state
 */
export function createVersionSnapshot(projectBlocks, version = 'v1.0') {
  const sections = {};

  const allBlocks = Object.values(projectBlocks || {}).flat().filter(Boolean);
  allBlocks.forEach(b => {
    const cleanContent = (b.content || '').replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
    const reqs = (b.requirements || []).map(r => ({
      reqId: r.reqId || '',
      description: (r.description || '').trim(),
      priority: r.priority || 'Medium',
      vv: r.vv || 'Inspection'
    }));

    sections[b.id] = {
      id: b.id,
      title: b.title,
      cleanContent,
      hasTable: Boolean(b.content && b.content.includes('<table')),
      hasFigure: Boolean(b.content && (b.content.includes('<figure') || b.content.includes('<img'))),
      reqs
    };
  });

  return {
    version,
    timestamp: new Date().toISOString(),
    sections
  };
}

/**
 * Determines whether a section block has been actively modified by the user
 * beyond standard empty template skeletons (&nbsp; cells).
 */
export function isSectionUserEdited(block) {
  if (!block || block.disabled) return false;

  // 1. Requirements added with meaningful description
  const hasRequirements = (block.requirements || []).some(r => (r.description || '').trim().length > 0);
  if (hasRequirements) return true;

  const content = (block.content || '').trim();
  if (!content) return false;

  // 2. Images or diagrams added
  if (content.includes('<img') || content.includes('<figure')) return true;

  // 3. Section with standard table skeleton
  const skel = standardTableSkeletons[block.id];
  if (skel && skel.html) {
    // Check if user added text before or after table
    const outsideText = content
      .replace(/<table[\s\S]*?<\/table>/gi, '')
      .replace(/<[^>]*>/g, '')
      .replace(/&nbsp;/g, ' ')
      .trim();
    if (outsideText.length > 0) return true;

    // Check if user filled any td cells beyond skeleton row titles
    const tdMatches = content.match(/<td[^>]*>([\s\S]*?)<\/td>/gi) || [];
    const skelTdMatches = skel.html.match(/<td[^>]*>([\s\S]*?)<\/td>/gi) || [];

    const currTexts = tdMatches.map(t => t.replace(/<[^>]*>/g, '').replace(/&nbsp;/g, '').trim()).filter(Boolean);
    const skelTexts = skelTdMatches.map(t => t.replace(/<[^>]*>/g, '').replace(/&nbsp;/g, '').trim()).filter(Boolean);

    if (currTexts.length > skelTexts.length) return true;
    for (let i = 0; i < currTexts.length; i++) {
      if (!skelTexts.includes(currTexts[i])) return true;
    }
    return false;
  }

  // 4. Section without skeleton: any non-blank text
  const clean = content.replace(/<[^>]*>/g, '').replace(/&nbsp;/g, '').trim();
  return clean.length > 0;
}

/**
 * Compares current project blocks against a previous version snapshot
 * or against default skeletons if no previous snapshot exists.
 */
export function computeVersionDiff(currentProjectBlocks, previousSnapshot = null) {
  const diffs = [];
  const allCurrentBlocks = Object.values(currentProjectBlocks || {}).flat().filter(Boolean);

  allCurrentBlocks.forEach(block => {
    if (!block || block.disabled) return;

    const blockId = block.id;
    const blockTitle = block.title;
    const currentClean = (block.content || '').replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
    const currentReqs = block.requirements || [];
    const currentHasTable = Boolean(block.content && block.content.includes('<table'));
    const currentHasFigure = Boolean(block.content && (block.content.includes('<figure') || block.content.includes('<img')));

    const prevSection = previousSnapshot?.sections?.[blockId];
    const changes = [];

    // Case 1: Comparing against a saved previous version snapshot
    if (prevSection) {
      // Check Requirements changes
      const prevReqMap = new Map();
      (prevSection.reqs || []).forEach(r => prevReqMap.set(r.reqId, r));

      currentReqs.forEach(currR => {
        if (!currR.reqId && !currR.description) return;
        const prevR = prevReqMap.get(currR.reqId);
        if (!prevR) {
          changes.push(`Added requirement ${currR.reqId || 'Item'} (${currR.priority || 'High'})`);
        } else if (prevR.description !== currR.description || prevR.priority !== currR.priority || prevR.vv !== currR.vv) {
          changes.push(`Modified requirement ${currR.reqId}`);
        }
      });

      // Check for removed requirements
      (prevSection.reqs || []).forEach(prevR => {
        if (!prevR.reqId) return;
        const stillExists = currentReqs.some(currR => currR.reqId === prevR.reqId);
        if (!stillExists) {
          changes.push(`Removed requirement ${prevR.reqId}`);
        }
      });

      // Check Table changes
      if (currentHasTable && !prevSection.hasTable) {
        changes.push('Added specification table');
      }

      // Check Figure / Diagram changes
      if (currentHasFigure && !prevSection.hasFigure) {
        changes.push('Added diagram / figure');
      }

      // Check Text Content change
      const prevClean = prevSection.cleanContent || '';
      if (Math.abs(currentClean.length - prevClean.length) > 15 || (currentClean && !prevClean)) {
        changes.push('Updated descriptive text / metrics');
      }
    } 
    // Case 2: No previous snapshot (detecting user modifications against baseline skeletons)
    else {
      if (isSectionUserEdited(block)) {
        const hasMeaningfulReqs = currentReqs.some(r => (r.description || '').trim().length > 0);
        if (hasMeaningfulReqs) {
          changes.push(`Defined ${currentReqs.length} requirement ${currentReqs.length === 1 ? 'item' : 'items'}`);
        }

        if (currentHasFigure) {
          changes.push('Included architectural diagram / figure');
        }

        const skel = standardTableSkeletons[blockId];
        if (currentHasTable && skel) {
          // Check if table cells have been filled
          const cellMatches = block.content.match(/<td[^>]*>([\s\S]*?)<\/td>/gi) || [];
          const populatedCells = cellMatches.filter(td => {
            const text = td.replace(/<[^>]*>/g, '').replace(/&nbsp;/g, '').trim();
            return text.length > 0;
          });
          if (populatedCells.length > 2) {
            changes.push('Populated specification matrix table');
          }
        }

        // Check if text exists outside table
        const outsideText = (block.content || '')
          .replace(/<table[\s\S]*?<\/table>/gi, '')
          .replace(/<[^>]*>/g, '')
          .replace(/&nbsp;/g, ' ')
          .trim();
        if (outsideText.length > 0) {
          changes.push('Updated descriptive text / metrics');
        } else if (changes.length === 0) {
          changes.push('Customized section content');
        }
      }
    }

    if (changes.length > 0) {
      diffs.push({
        sectionId: blockId,
        sectionTitle: blockTitle,
        changes
      });
    }
  });

  // Only considered initial baseline if no diffs were found at all
  const isInitialBaseline = !previousSnapshot && diffs.length === 0;

  return {
    diffs,
    isInitialBaseline,
    totalSectionsScanned: allCurrentBlocks.length,
    modifiedSectionsCount: diffs.length
  };
}

/**
 * Persistence helper: Loads saved snapshots from document_setup table
 */
export async function loadVersionSnapshots(supabase, projectId) {
  if (!supabase || !projectId) return {};
  try {
    const { data, error } = await supabase
      .from('document_setup')
      .select('value')
      .eq('project_id', projectId)
      .eq('key', '__VERSION_SNAPSHOTS__')
      .maybeSingle();

    if (error) {
      console.warn('[VersionDiff] Failed to fetch snapshots:', error.message);
      return {};
    }
    if (data?.value) {
      return typeof data.value === 'string' ? JSON.parse(data.value) : data.value;
    }
  } catch (e) {
    console.warn('[VersionDiff] Error loading snapshots:', e.message);
  }
  return {};
}

/**
 * Persistence helper: Saves a new version snapshot into document_setup
 */
export async function saveVersionSnapshot(supabase, projectId, version, snapshot, existing = null) {
  if (!supabase || !projectId || !version || !snapshot) return;
  try {
    const existingSnapshots = existing || await loadVersionSnapshots(supabase, projectId);
    const updated = {
      ...existingSnapshots,
      [version]: snapshot
    };

    // document_setup does not have a unique constraint on (project_id, key).
    // Use delete-then-insert to safely replace the record.
    await supabase
      .from('document_setup')
      .delete()
      .eq('project_id', projectId)
      .eq('key', '__VERSION_SNAPSHOTS__');

    const { error } = await supabase
      .from('document_setup')
      .insert([{
        project_id: projectId,
        key: '__VERSION_SNAPSHOTS__',
        entry_type: 'Guidance',
        value: JSON.stringify(updated)
      }]);

    if (error) {
      console.warn('[VersionDiff] Failed to save snapshot:', error.message);
    }
  } catch (e) {
    console.warn('[VersionDiff] Error saving snapshot:', e.message);
  }
}
