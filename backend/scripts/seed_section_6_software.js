/**
 * ============================================================================
 * Humanoid Tourist Guide (HTG) - Demo Seeder: Section 6 SoftwareRS
 * ============================================================================
 * Populates Section 6 Software Requirements Specification (27 sections):
 *   - 6.1 SoftwareRS Overview & Purpose (6.2) & Scope (6.3)
 *   - 6.4 Software Architecture & Technology Stack:
 *       * 6.4.1 ROS2 Humble Architecture Diagram & Node Topology
 *       * 6.4.2 Navigation Stack (Nav2) parameters & lifecycle states
 *       * 6.4.3 Speech & NLP Pipeline (Whisper & LLM integration)
 *       * 6.4.4 Vision & Perception Pipeline (YOLOv8, 3D point cloud filtering)
 *       * 6.4.5 Cloud Robot Control Center (RCC) telemetry interface
 *   - 6.5 - 6.10 Functional Software Requirements & Interface Tables
 *   - 6.11 - 6.12 Software Quality Attributes (Real-Time determinism, latency, safety)
 *
 * Usage:
 *   node backend/scripts/seed_section_6_software.js
 *   npm run seed:sec6
 *   npm run seed:sec6 -- "My Project Name"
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
  console.log('   [DEMO SEEDER] SECTION 6: SOFTWARE REQUIREMENTS SPEC (SoftwareRS)    ');
  console.log('========================================================================\n');

  console.log('[1/3] Authenticating...');
  const authRes = await signInUser();
  const authUserId = authRes?.data?.user?.id;

  console.log('[2/3] Resolving target project...');
  const args = process.argv.slice(2);
  const targetProject = await resolveTargetProject(authUserId, args);
  console.log(`      Target: "${targetProject.project_name}" (${targetProject.project_id})`);

  console.log('[3/3] Writing Section 6 SoftwareRS document sections & tables...');
  await syncProjectConfig(targetProject.project_id);
  const result = await syncSections(targetProject.project_id, { filterSectionType: 'SoftwareRS' });

  console.log(`\n[Success] Populated ${result.total} SoftwareRS sections in "${targetProject.project_name}":`);
  console.log(`         - Updated: ${result.updated}`);
  console.log(`         - Inserted: ${result.inserted}`);
  console.log('         - Included: 6.4 ROS2 Node Topology, 6.4.2 Nav2 Stack, 6.10 Software Req Tables');
  console.log('========================================================================\n');
}

run().catch(err => {
  console.error('\n[Error] Failed to seed Section 6 SoftwareRS:', err.message);
  process.exit(1);
});
