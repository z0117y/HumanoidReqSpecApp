/**
 * ============================================================================
 * HumanoidReqSpecApp - Shared Seeder Core Engine
 * ============================================================================
 * Provides shared authentication, project resolution, batch section syncing,
 * requirement seeding, and document setup utilities for demo scripts.
 */

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { supabase, signInUser, PROJECT_ID } = require('./supabaseHelper');

// Requirement to section mapping
const REQ_SECTION_MAP = {
  // Business Requirements
  'BR_1': '3.6.2',
  'BR_2': '3.6.2',
  'BR_3': '3.7.1',
  'BR_4': '3.7.1',
  // Stakeholder Requirements / Use Cases
  'UC_1': '4.3',
  'UC_2': '4.3',
  'UC_3': '4.3',
  'UC_4': '4.3',
  // System Requirements - Hardware & Functional
  'HR_101': '5.5.3',
  'HR_102': '5.5.3',
  'HR_201': '5.5.3',
  'HR_208': '5.5.3',
  'FR_1.1': '5.5.4',
  'FR_2.1': '5.5.4',
  'FR_3.1': '5.5.4',
  'FR_4.1': '5.5.4',
  // Software Requirements
  'SR_101': '6.10',
  'SR_102': '6.10',
  'SR_201': '6.10',
  'SR_208': '6.10'
};

function loadHtgDataset() {
  const datasetPath = path.resolve(__dirname, 'htg_demo_dataset.json');
  if (!fs.existsSync(datasetPath)) {
    throw new Error(`Dataset not found at ${datasetPath}. Please ensure htg_demo_dataset.json exists.`);
  }
  return JSON.parse(fs.readFileSync(datasetPath, 'utf8'));
}

async function resolveTargetProject(authUserId, rawArgs = []) {
  const isNew = rawArgs.includes('--new') || rawArgs.includes('-n') || rawArgs.includes('--create');

  if (isNew) {
    const nameArg = rawArgs.filter(a => !a.startsWith('-')).join(' ').trim();
    const projectName = nameArg || 'Humanoid Tourist Guide (HTG) Live Demo';

    console.log(`\n[Info] Creating fresh demonstration project: "${projectName}"...`);
    const newProjId = crypto.randomUUID();
    const { data: newProj, error: createErr } = await supabase
      .from('projects')
      .insert([{
        project_id: newProjId,
        project_name: projectName,
        humanoid_name: 'Unitree G1 / HTG GuideBot',
        acquirer: 'HTG Robotics & Tourism Consortium',
        description: 'Autonomous Humanoid Robot for Multimodal Cultural Tour Guidance and Real-Time Adaptive Navigation.',
        keywords: 'Humanoid, HRI, SLAM, Autonomous Navigation, IEEE 29148, ISO 13482',
        doc_version: 'v1.7',
        release_date: new Date().toISOString().split('T')[0],
        approvers: 'Dr. Azlan, Dr. Sarah Jenkins',
        written_by: 'Zhen Yu',
        reviewed_by: 'Jack',
        active_req_types: [
          'Business Requirements',
          'Stakeholder Requirements',
          'System Requirements',
          'Software Requirements'
        ],
        created_by: authUserId,
        status: 'In Progress'
      }])
      .select()
      .single();

    if (createErr) {
      throw new Error(`Failed to create new project: ${createErr.message}`);
    }

    await supabase.from('project_members').insert([{
      project_id: newProjId,
      user_id: authUserId,
      role: 'Leader'
    }]);

    console.log(`[Success] Created project ID: ${newProjId}`);
    return newProj;
  }

  const targetArg = rawArgs.filter(a => !a.startsWith('-')).join(' ').trim();
  const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

  if (targetArg && uuidRegex.test(targetArg)) {
    const { data } = await supabase
      .from('projects')
      .select('*')
      .eq('project_id', targetArg)
      .maybeSingle();

    if (data) return data;
    console.warn(`[Warn] Project ID ${targetArg} not found. Falling back...`);
  }

  if (targetArg) {
    const { data } = await supabase
      .from('projects')
      .select('*')
      .ilike('project_name', `%${targetArg}%`)
      .limit(1);

    if (data && data.length > 0) {
      return data[0];
    }
    console.warn(`[Warn] No project found matching "${targetArg}". Falling back...`);
  }

  // Fallback 1: PROJECT_ID from env
  if (PROJECT_ID) {
    const { data } = await supabase
      .from('projects')
      .select('*')
      .eq('project_id', PROJECT_ID)
      .maybeSingle();

    if (data) return data;
  }

  // Fallback 2: Latest project created by user
  const { data: userProjects } = await supabase
    .from('projects')
    .select('*')
    .order('created_at', { ascending: false })
    .limit(1);

  if (userProjects && userProjects.length > 0) {
    return userProjects[0];
  }

  throw new Error('No target project found. Please run with --new to create one.');
}

async function syncProjectConfig(projectId) {
  await supabase
    .from('projects')
    .update({
      active_req_types: [
        'Business Requirements',
        'Stakeholder Requirements',
        'System Requirements',
        'Software Requirements'
      ],
      doc_version: 'v1.7',
      release_date: '2026-09-06'
    })
    .eq('project_id', projectId);
}

async function syncSections(projectId, options = {}) {
  const { filterSectionType = null, filterSectionIds = null } = options;
  const dataset = loadHtgDataset();

  let targetSections = dataset.sections;
  if (filterSectionType) {
    const types = Array.isArray(filterSectionType) ? filterSectionType : [filterSectionType];
    targetSections = targetSections.filter(s => types.includes(s.section_type));
  }
  if (filterSectionIds) {
    const ids = Array.isArray(filterSectionIds) ? filterSectionIds : [filterSectionIds];
    targetSections = targetSections.filter(s => ids.includes(s.section_id));
  }

  // Fetch existing sections
  const { data: existingSections } = await supabase
    .from('document_sections')
    .select('doc_section, section_id, section_type')
    .eq('project_id', projectId);

  const existingMap = {};
  (existingSections || []).forEach(s => {
    existingMap[`${s.section_type}:${s.section_id}`] = s.doc_section;
  });

  const sectionsToInsert = [];
  const updatePromises = [];

  for (const s of targetSections) {
    const key = `${s.section_type}:${s.section_id}`;
    const existingDocSection = existingMap[key];

    if (existingDocSection) {
      updatePromises.push(
        supabase
          .from('document_sections')
          .update({
            title: s.title,
            content: s.content
          })
          .eq('doc_section', existingDocSection)
      );
    } else {
      sectionsToInsert.push({
        project_id: projectId,
        section_id: s.section_id,
        section_type: s.section_type,
        title: s.title,
        content: s.content
      });
    }
  }

  // Execute updates in parallel chunks
  const chunkSize = 15;
  let updatedCount = 0;
  for (let i = 0; i < updatePromises.length; i += chunkSize) {
    const chunk = updatePromises.slice(i, i + chunkSize);
    await Promise.all(chunk);
    updatedCount += chunk.length;
  }

  // Insert missing sections
  if (sectionsToInsert.length > 0) {
    for (let i = 0; i < sectionsToInsert.length; i += 25) {
      const batch = sectionsToInsert.slice(i, i + 25);
      await supabase.from('document_sections').insert(batch);
    }
  }

  return {
    total: targetSections.length,
    updated: updatedCount,
    inserted: sectionsToInsert.length
  };
}

async function syncRequirements(projectId, options = {}) {
  const { filterSectionTypes = null } = options;
  const dataset = loadHtgDataset();

  // Fetch section map to link section_id
  const { data: allProjectSections } = await supabase
    .from('document_sections')
    .select('doc_section, section_id, section_type')
    .eq('project_id', projectId);

  const sectionIdToUuid = {};
  (allProjectSections || []).forEach(s => {
    sectionIdToUuid[s.section_id] = s.doc_section;
    sectionIdToUuid[`${s.section_type}:${s.section_id}`] = s.doc_section;
  });

  let targetReqs = dataset.reqs;
  if (filterSectionTypes) {
    const types = Array.isArray(filterSectionTypes) ? filterSectionTypes : [filterSectionTypes];
    targetReqs = targetReqs.filter(r => types.includes(r.section_type));
    // Clear only filtered types
    await supabase
      .from('requirements')
      .delete()
      .eq('project_id', projectId)
      .in('section_type', types);
  } else {
    // Clear all requirements
    await supabase
      .from('requirements')
      .delete()
      .eq('project_id', projectId);
  }

  const reqsToInsert = targetReqs.map(r => {
    const targetSectionNum = REQ_SECTION_MAP[r.req_id] || '3.6.2';
    const targetDocSectionUuid = sectionIdToUuid[targetSectionNum] || null;

    return {
      requirement_id: crypto.randomUUID(),
      project_id: projectId,
      section_type: r.section_type,
      section_id: targetDocSectionUuid,
      req_id: r.req_id,
      description: r.description,
      priority: r.priority,
      v_and_v: r.v_and_v,
      linkage: r.linkage
    };
  });

  if (reqsToInsert.length > 0) {
    for (let i = 0; i < reqsToInsert.length; i += 25) {
      const batch = reqsToInsert.slice(i, i + 25);
      const { error: insErr } = await supabase.from('requirements').insert(batch);
      if (insErr) {
        console.error('Failed to insert requirements batch:', insErr);
        throw insErr;
      }
    }
  }

  return { inserted: reqsToInsert.length };
}

async function syncDocumentSetup(projectId, options = {}) {
  const dataset = loadHtgDataset();

  // Clear non-system document setup
  await supabase
    .from('document_setup')
    .delete()
    .eq('project_id', projectId)
    .in('entry_type', ['Glossary', 'Acronym', 'Compliance', 'Guidance']);

  const setupToInsert = dataset.setup.map(s => ({
    setup_id: crypto.randomUUID(),
    project_id: projectId,
    entry_type: s.entry_type,
    key: s.key,
    value: s.value
  }));

  if (setupToInsert.length > 0) {
    for (let i = 0; i < setupToInsert.length; i += 20) {
      const batch = setupToInsert.slice(i, i + 20);
      await supabase.from('document_setup').insert(batch);
    }
  }

  return { inserted: setupToInsert.length };
}

module.exports = {
  supabase,
  signInUser,
  loadHtgDataset,
  resolveTargetProject,
  syncProjectConfig,
  syncSections,
  syncRequirements,
  syncDocumentSetup
};
