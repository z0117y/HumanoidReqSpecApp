/**
 * ============================================================================
 * Humanoid Tourist Guide (HTG) - Demo Seeder: Section 2 & RTM Traceability
 * ============================================================================
 * Populates Section 2 Requirements Traceability Matrix and Structured Requirements:
 *   - 20 Structured Requirements across all levels:
 *       * Business Requirements (BR_1 to BR_4)
 *       * Use Case Requirements (UC_1 to UC_4)
 *       * Hardware Requirements (HR_101, HR_102, HR_201, HR_208)
 *       * Functional Requirements (FR_1.1 to FR_4.1)
 *       * Software Requirements (SR_101, SR_102, SR_201, SR_208)
 *   - Verification & Validation (V&V) methods: A (Inspection), T (Test), D (Demonstration), An (Analysis)
 *   - Traceability Linkages: End-to-end forward and backward trace links (e.g., BR_1 -> UC_1 -> FR_1.1 -> SR_101)
 *
 * Usage:
 *   node backend/scripts/seed_section_2_rtm.js
 *   npm run seed:rtm
 *   npm run seed:rtm -- "My Project Name"
 * ============================================================================
 */

const {
  signInUser,
  resolveTargetProject,
  syncProjectConfig,
  syncRequirements
} = require('./demoSeederCore');

async function run() {
  console.log('\n========================================================================');
  console.log('   [DEMO SEEDER] SECTION 2: RTM MATRIX & STRUCTURED REQUIREMENTS      ');
  console.log('========================================================================\n');

  console.log('[1/3] Authenticating...');
  const authRes = await signInUser();
  const authUserId = authRes?.data?.user?.id;

  console.log('[2/3] Resolving target project...');
  const args = process.argv.slice(2);
  const targetProject = await resolveTargetProject(authUserId, args);
  console.log(`      Target: "${targetProject.project_name}" (${targetProject.project_id})`);

  console.log('[3/3] Writing 20 Structured Requirements with V&V and RTM Traceability Linkages...');
  await syncProjectConfig(targetProject.project_id);
  const result = await syncRequirements(targetProject.project_id);

  console.log(`\n[Success] Seeded ${result.inserted} Requirements with End-to-End Linkages into "${targetProject.project_name}".`);
  console.log('         - Business Requirements (BR_1 .. BR_4)');
  console.log('         - Stakeholder / Use Cases (UC_1 .. UC_4)');
  console.log('         - Hardware Requirements (HR_101 .. HR_208)');
  console.log('         - System Functional Requirements (FR_1.1 .. FR_4.1)');
  console.log('         - Software Requirements (SR_101 .. SR_208)');
  console.log('         - Full RTM Matrix trace chain (BR -> UC -> FR/HR -> SR)');
  console.log('========================================================================\n');
}

run().catch(err => {
  console.error('\n[Error] Failed to seed Section 2 RTM Requirements:', err.message);
  process.exit(1);
});
