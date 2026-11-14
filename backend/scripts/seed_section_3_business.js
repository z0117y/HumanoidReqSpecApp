/**
 * ============================================================================
 * Humanoid Tourist Guide (HTG) - Demo Seeder: Section 3 BusinessRS
 * ============================================================================
 * Populates Section 3 Business Requirements Specification (21 sections):
 *   - 3.1 BusinessRS Overview
 *   - 3.2 Business Purpose
 *   - 3.3 Business Overview & Org Structure
 *   - 3.4 Business Scope
 *   - 3.5 Major Stakeholders Matrix Table
 *   - 3.6 Business Management Requirements (Goals, Mission, Business Model, Info Env)
 *   - 3.7 Business Operational Requirements (Processes, Policies, Constraints, Modes, Quality)
 *   - 3.8 Preliminary Operational Concept & Scenarios (Architecture & Sequence Flows)
 *   - 3.9 Project Constraints
 *
 * Usage:
 *   node backend/scripts/seed_section_3_business.js
 *   npm run seed:sec3
 *   npm run seed:sec3 -- "My Project Name"
 * ============================================================================
 */

const {
  signInUser,
  resolveTargetProject,
  syncProjectConfig,
  syncSections
} = require('./demoSeederCore');

async function run() {
  console.log('\n========================================================================');
  console.log('   [DEMO SEEDER] SECTION 3: BUSINESS REQUIREMENTS SPEC (BusinessRS)   ');
  console.log('========================================================================\n');

  console.log('[1/3] Authenticating...');
  const authRes = await signInUser();
  const authUserId = authRes?.data?.user?.id;

  console.log('[2/3] Resolving target project...');
  const args = process.argv.slice(2);
  const targetProject = await resolveTargetProject(authUserId, args);
  console.log(`      Target: "${targetProject.project_name}" (${targetProject.project_id})`);

  console.log('[3/3] Writing Section 3 BusinessRS document sections & tables...');
  await syncProjectConfig(targetProject.project_id);
  const result = await syncSections(targetProject.project_id, { filterSectionType: 'BusinessRS' });

  console.log(`\n[Success] Populated ${result.total} BusinessRS sections in "${targetProject.project_name}":`);
  console.log(`         - Updated: ${result.updated}`);
  console.log(`         - Inserted: ${result.inserted}`);
  console.log('         - Included: 3.5 Stakeholder Matrix, 3.7 Process Tables, 3.8 Operational Scenarios');
  console.log('========================================================================\n');
}

run().catch(err => {
  console.error('\n[Error] Failed to seed Section 3 BusinessRS:', err.message);
  process.exit(1);
});
