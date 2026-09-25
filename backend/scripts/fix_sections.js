const { supabase, signInUser, PROJECT_ID } = require('./supabaseHelper');

async function fixProjectSections() {
  await signInUser();

  const pid = PROJECT_ID;

  // Fix 3.3 and 3.4 in project
  console.log('Fixing 3.3 and 3.4 titles in project...');
  await supabase.from('document_sections')
    .update({ title: 'Business scope' })
    .eq('project_id', pid)
    .eq('section_id', '3.3');

  await supabase.from('document_sections')
    .update({ title: 'Business overview' })
    .eq('project_id', pid)
    .eq('section_id', '3.4');

  await supabase.from('document_sections')
    .update({ title: 'Project Constraints' })
    .eq('project_id', pid)
    .eq('section_id', '3.9');

  console.log('Done fixing sections!');
}

fixProjectSections();
