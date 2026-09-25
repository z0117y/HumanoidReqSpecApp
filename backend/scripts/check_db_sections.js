const { supabase, signInUser, PROJECT_ID } = require('./supabaseHelper');

async function checkProjects() {
  await signInUser();
  const projectIds = [
    PROJECT_ID
  ];

  for (const pid of projectIds) {
    console.log(`\n=== Checking Project ${pid} ===`);
    const { data: proj } = await supabase.from('projects').select('title, active_req_types').eq('id', pid).single();
    console.log('Project title:', proj ? proj.title : 'Not found');
    
    const { data: sections } = await supabase.from('document_sections').select('section_id, section_type, title').eq('project_id', pid);
    console.log(`Total sections in DB: ${sections ? sections.length : 0}`);
    
    if (sections) {
      const sec3 = sections.filter(s => s.section_id.startsWith('3.')).sort((a,b) => a.section_id.localeCompare(b.section_id, undefined, { numeric: true }));
      console.log('Section 3 entries:');
      sec3.forEach(s => console.log(`  ${s.section_id}: ${s.title}`));
    }
  }
}

checkProjects();
