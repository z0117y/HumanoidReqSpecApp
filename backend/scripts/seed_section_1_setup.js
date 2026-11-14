/**
 * ============================================================================
 * Humanoid Tourist Guide (HTG) - Demo Seeder: Section 1 & Document Setup
 * ============================================================================
 * Populates Document Setup, Project Details, Metadata, and Formal References:
 *   - Document Metadata: Version v1.7, release date, approvers
 *   - 1.5.1 Compliance Standards (ISO 13482, IEEE 29148, ISO 9241, ISO/IEC/IEEE 15288)
 *   - 1.5.2 Guidance Documents (Robotics guidelines, ethics, safety frameworks)
 *   - 1.6 Terms and Definitions (Glossary)
 *   - 1.7 Acronyms and Abbreviations (ROS2, SLAM, HRI, LiDAR, IMU, etc.)
 *
 * Usage:
 *   node backend/scripts/seed_section_1_setup.js
 *   npm run seed:setup
 *   npm run seed:setup -- "My Project Name"
 * ============================================================================
 */

const {
  signInUser,
  resolveTargetProject,
  syncProjectConfig,
  syncDocumentSetup
} = require('./demoSeederCore');

async function run() {
  console.log('\n========================================================================');
  console.log('    [DEMO SEEDER] SECTION 1: DOCUMENT SETUP & FORMAL REFERENCES       ');
  console.log('========================================================================\n');

  console.log('[1/3] Authenticating...');
  const authRes = await signInUser();
  const authUserId = authRes?.data?.user?.id;

  console.log('[2/3] Resolving target project...');
  const args = process.argv.slice(2);
  const targetProject = await resolveTargetProject(authUserId, args);
  console.log(`      Target: "${targetProject.project_name}" (${targetProject.project_id})`);

  console.log('[3/3] Writing Document Setup (Terms, Acronyms, Compliance & Guidance)...');
  await syncProjectConfig(targetProject.project_id);
  const result = await syncDocumentSetup(targetProject.project_id);

  console.log(`\n[Success] Seeded ${result.inserted} Document Setup entries into "${targetProject.project_name}".`);
  console.log('         - 1.5.1 Compliance Standards');
  console.log('         - 1.5.2 Guidance Documents');
  console.log('         - 1.6 Terms & Definitions (Glossary)');
  console.log('         - 1.7 Acronyms & Abbreviations');
  console.log('========================================================================\n');
}

run().catch(err => {
  console.error('\n[Error] Failed to seed Section 1 Setup:', err.message);
  process.exit(1);
});
