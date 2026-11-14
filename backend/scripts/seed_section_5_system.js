/**
 * ============================================================================
 * Humanoid Tourist Guide (HTG) - Demo Seeder: Section 5 SystemRS
 * ============================================================================
 * Populates Section 5 System Requirements Specification (43 sections):
 *   - 5.1 SystemRS Overview & Purpose (5.2) & Scope (5.3)
 *   - 5.4 Overall Description & Context Architecture Diagram
 *   - 5.5 Detailed System Requirements:
 *       * 5.5.1 Functional System Requirements
 *       * 5.5.2 External Interfaces (Hardware, Software, User, Comms)
 *       * 5.5.3 Hardware System Requirements (Unitree G1 Actuators, LiDAR, IMU, Battery)
 *       * 5.5.4 Safety & Emergency E-Stop System Requirements (ISO 13482 compliance)
 *       * 5.5.5 Physical Characteristics & Locomotion tables
 *   - 5.6 Non-Functional System Requirements (Performance, Reliability, Security)
 *
 * Usage:
 *   node backend/scripts/seed_section_5_system.js
 *   npm run seed:sec5
 *   npm run seed:sec5 -- "My Project Name"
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
  console.log('    [DEMO SEEDER] SECTION 5: SYSTEM REQUIREMENTS SPEC (SystemRS)       ');
  console.log('========================================================================\n');

  console.log('[1/3] Authenticating...');
  const authRes = await signInUser();
  const authUserId = authRes?.data?.user?.id;

  console.log('[2/3] Resolving target project...');
  const args = process.argv.slice(2);
  const targetProject = await resolveTargetProject(authUserId, args);
  console.log(`      Target: "${targetProject.project_name}" (${targetProject.project_id})`);

  console.log('[3/3] Writing Section 5 SystemRS document sections & tables...');
  await syncProjectConfig(targetProject.project_id);
  const result = await syncSections(targetProject.project_id, { filterSectionType: 'SystemRS' });

  console.log(`\n[Success] Populated ${result.total} SystemRS sections in "${targetProject.project_name}":`);
  console.log(`         - Updated: ${result.updated}`);
  console.log(`         - Inserted: ${result.inserted}`);
  console.log('         - Included: 5.4 Context Architecture, 5.5.3 Hardware Tables, 5.6 Non-Functional Tables');
  console.log('========================================================================\n');
}

run().catch(err => {
  console.error('\n[Error] Failed to seed Section 5 SystemRS:', err.message);
  process.exit(1);
});
