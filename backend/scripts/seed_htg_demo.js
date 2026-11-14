/**
 * ============================================================================
 * HumanoidReqSpecApp - Master FYP Demonstration Seeding Script (All-in-One)
 * ============================================================================
 * 
 * In one command, populates the entire HTG specification into your project:
 *   - Section 1: Document Details, Approvers, ISO 13482/IEEE 29148 Compliance,
 *                Guidance, Terms & Definitions, Acronyms (24 setup items)
 *   - Section 2: Requirements Traceability Matrix (RTM) with 20 Structured
 *                Requirements (BR, UC, HR, FR, SR) with V&V & end-to-end trace links
 *   - Section 3: Business Requirements Specification (BusinessRS - 21 sections)
 *   - Section 4: Stakeholder Requirements Specification (StakeholderRS - 15 sections)
 *   - Section 5: System Requirements Specification (SystemRS - 43 sections)
 *   - Section 6: Software Requirements Specification (SoftwareRS - 27 sections)
 *   Total: 106 Document Sections, 20 Requirements, 24 Setup items.
 * 
 * Usage during demonstration:
 *   npm run demo:seed                          (seeds into active / latest project)
 *   npm run demo:seed -- "Project Name"        (seeds into matching project by name)
 *   npm run demo:seed -- <project_uuid>        (seeds into project by UUID)
 *   npm run demo:seed -- --new "Demo Project"  (creates a brand new project & seeds it)
 * ============================================================================
 */

const {
  signInUser,
  resolveTargetProject,
  syncProjectConfig,
  syncSections,
  syncRequirements,
  syncDocumentSetup
} = require('./demoSeederCore');

async function runDemoSeeder() {
  console.log('\n========================================================================');
  console.log('       HUMANOID REQ SPEC APP - MASTER HTG DEMONSTRATION SEEDER         ');
  console.log('========================================================================\n');

  // Step 1: Sign in
  console.log('[1/5] Authenticating to Supabase...');
  const authRes = await signInUser();
  const authUserId = authRes?.data?.user?.id;

  // Step 2: Target Project
  const args = process.argv.slice(2);
  const targetProject = await resolveTargetProject(authUserId, args);
  const targetProjectId = targetProject.project_id;

  console.log(`\n[2/5] Target Project:`);
  console.log(`      ID:    ${targetProjectId}`);
  console.log(`      Name:  "${targetProject.project_name}"`);

  // Step 3: Project Configuration
  console.log('\n[3/5] Syncing Project Configuration & Metadata...');
  await syncProjectConfig(targetProjectId);
  const setupResult = await syncDocumentSetup(targetProjectId);
  console.log(`      -> Seeded ${setupResult.inserted} Document Setup entries (Terms, Acronyms, Standards, Guidance).`);

  // Step 4: Document Sections (106 sections across Business, Stakeholder, System, Software)
  console.log('\n[4/5] Syncing All Document Sections (106 Sections with Tables & Diagrams)...');
  const secResult = await syncSections(targetProjectId);
  console.log(`      -> Processed ${secResult.total} Sections (${secResult.updated} updated, ${secResult.inserted} inserted).`);

  // Step 5: Requirements & RTM Linkages
  console.log('\n[5/5] Syncing 20 Structured Requirements & Traceability Matrix Links...');
  const reqResult = await syncRequirements(targetProjectId);
  console.log(`      -> Successfully seeded ${reqResult.inserted} Requirements with End-to-End RTM linkages.`);

  console.log('\n========================================================================');
  console.log('              DEMONSTRATION SEEDING COMPLETED SUCCESSFULLY!            ');
  console.log('========================================================================');
  console.log(`\nProject "${targetProject.project_name}" is now fully populated with:`);
  console.log(`  ✓ Section 1: Project Details, Compliance Standards, Terms & Acronyms`);
  console.log(`  ✓ Section 2: Complete Requirements Traceability Matrix (RTM)`);
  console.log(`  ✓ Section 3: BusinessRS (3.1 - 3.9) with Business Drivers & Policies`);
  console.log(`  ✓ Section 4: StakeholderRS (4.1 - 4.5) with Use Cases & Process Tables`);
  console.log(`  ✓ Section 5: SystemRS (5.1 - 5.6) with Architecture & Hardware Tables`);
  console.log(`  ✓ Section 6: SoftwareRS (6.1 - 6.12) with ROS2 Architecture & Data Tables`);
  console.log(`  ✓ 20 Traceable Requirements with V&V methods (A/T/D/An)`);
  console.log(`\nTo view in browser:`);
  console.log(`  1. Open http://localhost:5173`);
  console.log(`  2. Click on "${targetProject.project_name}"`);
  console.log(`  3. Switch between tabs or click "Preview All" to see the full document!\n`);
}

runDemoSeeder().catch(err => {
  console.error('\n[Error] Seeding failed:', err);
  process.exit(1);
});
