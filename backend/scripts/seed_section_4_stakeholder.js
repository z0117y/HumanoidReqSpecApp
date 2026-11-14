/**
 * ============================================================================
 * Humanoid Tourist Guide (HTG) - Demo Seeder: Section 4 StakeholderRS
 * ============================================================================
 * Populates Section 4 Stakeholder Requirements Specification (15 sections):
 *   - 4.1 StakeholderRS Overview
 *   - 4.2 System Operational Requirements:
 *       * 4.2.1 System Processes Matrix Table (SP-1.1 to SP-3.2)
 *       * 4.2.2 Operational Policies & Safety Rules Table (POL-001 to POL-004)
 *       * 4.2.3 Operational Constraints Table
 *       * 4.2.4 Operational Modes & States Table (Nominal Tour, Low Power, Emergency)
 *       * 4.2.5 Operational Quality Attributes Table (Safety, Availability, Usability)
 *   - 4.3 Stakeholders / Users Requirements (Tourists, Operators, Curators)
 *   - 4.4 Detailed Life-Cycle Concepts & Use Case Scenarios
 *
 * Usage:
 *   node backend/scripts/seed_section_4_stakeholder.js
 *   npm run seed:sec4
 *   npm run seed:sec4 -- "My Project Name"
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
  console.log(' [DEMO SEEDER] SECTION 4: STAKEHOLDER REQUIREMENTS SPEC (StakeholderRS)');
  console.log('========================================================================\n');

  console.log('[1/3] Authenticating...');
  const authRes = await signInUser();
  const authUserId = authRes?.data?.user?.id;

  console.log('[2/3] Resolving target project...');
  const args = process.argv.slice(2);
  const targetProject = await resolveTargetProject(authUserId, args);
  console.log(`      Target: "${targetProject.project_name}" (${targetProject.project_id})`);

  console.log('[3/3] Writing Section 4 StakeholderRS document sections & tables...');
  await syncProjectConfig(targetProject.project_id);
  const result = await syncSections(targetProject.project_id, { filterSectionType: 'StakeholderRS' });

  console.log(`\n[Success] Populated ${result.total} StakeholderRS sections in "${targetProject.project_name}":`);
  console.log(`         - Updated: ${result.updated}`);
  console.log(`         - Inserted: ${result.inserted}`);
  console.log('         - Included: 4.2.1 System Processes Matrix, 4.2.2 Safety Policies, 4.3 Use Cases');
  console.log('========================================================================\n');
}

run().catch(err => {
  console.error('\n[Error] Failed to seed Section 4 StakeholderRS:', err.message);
  process.exit(1);
});
