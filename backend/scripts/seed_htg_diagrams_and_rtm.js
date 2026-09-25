const path = require('path');
const fs = require('fs');
const { supabase, signInUser, PROJECT_ID } = require('./supabaseHelper');

function imageToDataUri(filename) {
  const filepath = path.resolve(__dirname, '../../extracted_diagrams', filename);
  if (!fs.existsSync(filepath)) {
    console.warn(`File not found: ${filepath}`);
    return null;
  }
  const ext = path.extname(filename).toLowerCase().replace('.', '');
  const mime = ext === 'jpg' || ext === 'jpeg' ? 'image/jpeg' : 'image/png';
  const buf = fs.readFileSync(filepath);
  return `data:${mime};base64,${buf.toString('base64')}`;
}

function makeFigureHtml(figNum, caption, filename) {
  const dataUri = imageToDataUri(filename);
  if (!dataUri) return '';
  return `
<figure class="diagram-figure" data-figure-num="${figNum}" data-caption="${caption}" style="margin: 20px 0; text-align: center;">
  <img src="${dataUri}" alt="${caption}" style="max-width: 95%; max-height: 520px; height: auto; border: 1px solid #cbd5e1; border-radius: 8px; box-shadow: 0 2px 8px rgba(0,0,0,0.06); margin: 0 auto; display: block;" />
  <figcaption style="font-weight: 600; font-size: 9.5pt; color: #475569; margin-top: 8px; font-style: italic;">
    ${figNum}. ${caption}
  </figcaption>
</figure>
`;
}

async function main() {
  console.log('1. Signing in...');
  await signInUser();

  // Fetch all sections for the HTG project
  console.log('2. Fetching document_sections for HTG project...');
  const { data: sections, error: secErr } = await supabase
    .from('document_sections')
    .select('*')
    .eq('project_id', PROJECT_ID);
  if (secErr) throw secErr;

  console.log(`Found ${sections.length} sections in DB.`);

  // Map of sections to update with figures
  const sectionUpdates = {
    '3.7.1': [
      { figNum: 'Figure 3.7.1.1', caption: 'BP-1: Robot Deployment Cycle', file: 'page_14_Image278.png' },
      { figNum: 'Figure 3.7.1.2', caption: 'BP-2: Daily Visitor Engagement', file: 'page_14_Image280.png' },
      { figNum: 'Figure 3.7.1.3', caption: 'BP-3: Operational Analytics', file: 'page_14_Image282.png' }
    ],
    '3.8.2': [
      { figNum: 'Figure 3.8.2.1', caption: 'Scenario SC-1: Peak Season Tour Activation Sequence Diagram', file: 'page_20_Image300.png' },
      { figNum: 'Figure 3.8.2.2', caption: 'Scenario SC-2: Storm Emergency Protocol Sequence Diagram', file: 'page_21_Image302.png' },
      { figNum: 'Figure 3.8.2.3', caption: 'Scenario SC-3: Personality Hot Update Sequence Diagram', file: 'page_22_Image304.png' }
    ],
    '4.2.1': [
      { figNum: 'Figure 4.2.1.1', caption: 'System Process SP-2.1 Tour Initiation Activity Sequence', file: 'page_25_Image308.png' }
    ],
    '4.2.4': [
      { figNum: 'Figure 4.2.4.1', caption: 'State Transition Diagram for HTG Operational Modes', file: 'page_27_Image311.png' }
    ],
    '4.3': [
      { figNum: 'Figure 4.3.2', caption: 'The use case diagram for the Humanoid Tourist Guide (HTG) system', file: 'page_29_Image314.png' }
    ],
    '4.4.2': [
      { figNum: 'Figure 4.4.2.1', caption: 'Scenario SC-4: Cultural Heritage Tour Sequence Diagram', file: 'page_36_Image322.png' },
      { figNum: 'Figure 4.4.2.2', caption: 'Scenario SC-5: Component Failure Recovery Sequence Diagram', file: 'page_36_Image323.png' }
    ],
    '4.4.5': [
      { figNum: 'Figure 4.4.5.1', caption: 'Update Management & Support Lifecycle Diagram', file: 'page_38_Image331.png' }
    ],
    '5.4.1': [
      { figNum: 'Figure 5.4.1.1', caption: 'HTG System Context and Interface Architecture Diagram', file: 'page_41_Image340.png' }
    ],
    '5.5.3': [
      { figNum: 'Figure 5.5.3.1', caption: 'HTG Design Generate Example', file: 'page_44_Image346.jpg' }
    ],
    '5.5.5.1': [
      { figNum: 'Figure 5.5.5.1', caption: 'System-to-System Interface Architecture Diagram', file: 'page_50_Image370.png' }
    ],
    '5.5.5.2': [
      { figNum: 'Figure 5.5.5.2', caption: 'Internal & Peripheral Hardware Interface Diagram', file: 'page_51_Image372.jpg' }
    ],
    '6.4': [
      { figNum: 'Figure 6.4.1', caption: 'HTG RCC System Web Application Architecture on AWS', file: 'page_73_Image397.png' },
      { figNum: 'Figure 6.4.2', caption: 'HTG RCC System Product Perspective', file: 'page_74_Image400.png' }
    ]
  };

  console.log('3. Embedding figures into section content...');
  for (const sec of sections) {
    const configs = sectionUpdates[sec.section_id];
    if (configs && configs.length > 0) {
      console.log(`Processing section ${sec.section_id} (${sec.title}) with ${configs.length} figures...`);
      let content = sec.content || '';
      
      // Clean up previous figures to prevent duplicates
      content = content.replace(/<figure[\s\S]*?<\/figure>/gi, '').trim();

      // Append figures cleanly
      configs.forEach(cfg => {
        const figHtml = makeFigureHtml(cfg.figNum, cfg.caption, cfg.file);
        content += '\n' + figHtml;
      });

      const { error: updErr } = await supabase
        .from('document_sections')
        .update({ content })
        .eq('doc_section', sec.doc_section);

      if (updErr) {
        console.error(`Error updating section ${sec.section_id}:`, updErr);
      } else {
        console.log(`Updated section ${sec.section_id} successfully.`);
      }
    }
  }

  // 4. Seed the Complete Requirement Traceability Matrix (RTM)
  console.log('4. Seeding full 17-column Requirements Traceability Matrix...');
  
  // Find doc_section UUID for key sections
  const secMap = {};
  sections.forEach(s => {
    secMap[`${s.section_type}:${s.section_id}`] = s.doc_section;
    secMap[s.section_id] = s.doc_section;
  });

  const sec362 = secMap['BusinessRS:3.6.2'] || secMap['3.6.2'] || sections.find(s => s.section_id === '3.6.2')?.doc_section;
  const sec43 = secMap['StakeholderRS:4.3'] || secMap['4.3'] || sections.find(s => s.section_id === '4.3')?.doc_section;
  const sec554 = secMap['SystemRS:5.5.4'] || secMap['5.5.4'] || sections.find(s => s.section_id === '5.5.4')?.doc_section;
  const sec553 = secMap['SystemRS:5.5.3'] || secMap['5.5.3'] || sections.find(s => s.section_id === '5.5.3')?.doc_section;
  const sec610 = secMap['SoftwareRS:6.10'] || secMap['6.10'] || sections.find(s => s.section_id === '6.10')?.doc_section;

  // The 18 interconnected requirements from HTG Reference Document Pages 8-9
  const requirementsToSeed = [
    // Level 1: Business Requirements (BR)
    {
      project_id: PROJECT_ID,
      section_type: 'BusinessRS',
      section_id: sec362,
      req_id: 'BR_1',
      description: 'Provide engaging tourist experiences',
      priority: 'High',
      v_and_v: 'User acceptance',
      linkage: ''
    },
    {
      project_id: PROJECT_ID,
      section_type: 'BusinessRS',
      section_id: sec362,
      req_id: 'BR_2',
      description: 'Enable adaptive human_robot interaction in physical spaces',
      priority: 'High',
      v_and_v: 'Evaluation of HRI',
      linkage: ''
    },

    // Level 2: Stakeholder / User Requirements (UC)
    {
      project_id: PROJECT_ID,
      section_type: 'StakeholderRS',
      section_id: sec43,
      req_id: 'UC_1',
      description: 'Initiate Tour (Tourists)',
      priority: 'High',
      v_and_v: 'Field trials',
      linkage: 'BR_1'
    },
    {
      project_id: PROJECT_ID,
      section_type: 'StakeholderRS',
      section_id: sec43,
      req_id: 'UC_2',
      description: 'Adapt Narration (Tourists)',
      priority: 'High',
      v_and_v: 'Demo review',
      linkage: 'BR_1'
    },
    {
      project_id: PROJECT_ID,
      section_type: 'StakeholderRS',
      section_id: sec43,
      req_id: 'UC_3',
      description: 'Handle Emergency (Tourist Attraction Operator Staff)',
      priority: 'High',
      v_and_v: 'Multi_group testing',
      linkage: 'BR_2'
    },
    {
      project_id: PROJECT_ID,
      section_type: 'StakeholderRS',
      section_id: sec43,
      req_id: 'UC_4',
      description: 'Update Personality (Developer/Maintainer/Operator Team)',
      priority: 'High',
      v_and_v: 'Random interrupt test',
      linkage: 'BR_2'
    },

    // Level 3: System Functional Requirements (FR)
    {
      project_id: PROJECT_ID,
      section_type: 'SystemRS',
      section_id: sec554,
      req_id: 'FR_1.1',
      description: 'The system shall autonomously navigate outdoor paths with ≤0.2m deviation from planned route',
      priority: 'High',
      v_and_v: 'SLAM accuracy testing (±5cm tolerance)',
      linkage: 'UC_1'
    },
    {
      project_id: PROJECT_ID,
      section_type: 'SystemRS',
      section_id: sec554,
      req_id: 'FR_2.1',
      description: 'The system shall switch narration content within ≤ 500ms when engagement drops below 60%',
      priority: 'High',
      v_and_v: 'Latency benchmarking',
      linkage: 'UC_2'
    },
    {
      project_id: PROJECT_ID,
      section_type: 'SystemRS',
      section_id: sec554,
      req_id: 'FR_3.1',
      description: 'The system shall execute emergency stop within ≤0.5s of obstacle detection in 0.5m safety zone',
      priority: 'High',
      v_and_v: 'High-speed camera validation',
      linkage: 'UC_3'
    },
    {
      project_id: PROJECT_ID,
      section_type: 'SystemRS',
      section_id: sec554,
      req_id: 'FR_4.1',
      description: 'The system shall deploy personality updates during tour gaps with zero disruption',
      priority: 'High',
      v_and_v: 'Tour continuity monitoring',
      linkage: 'UC_4'
    },

    // Level 4: Hardware Requirements (HR)
    {
      project_id: PROJECT_ID,
      section_type: 'SystemRS',
      section_id: sec553,
      req_id: 'HR_101',
      description: '120° FOV depth camera',
      priority: 'High',
      v_and_v: 'Bench test',
      linkage: 'FR_1.1'
    },
    {
      project_id: PROJECT_ID,
      section_type: 'SystemRS',
      section_id: sec553,
      req_id: 'HR_102',
      description: 'Noise_canceling mic array',
      priority: 'High',
      v_and_v: 'Acoustic test',
      linkage: 'FR_2.1'
    },
    {
      project_id: PROJECT_ID,
      section_type: 'SystemRS',
      section_id: sec553,
      req_id: 'HR_201',
      description: 'Adjustable screen (±30°)',
      priority: 'High',
      v_and_v: 'Mechanical Joint Durability Testing',
      linkage: 'FR_3.1'
    },
    {
      project_id: PROJECT_ID,
      section_type: 'SystemRS',
      section_id: sec553,
      req_id: 'HR_208',
      description: 'Joint torque limiter (≤ 15Nm)',
      priority: 'High',
      v_and_v: 'Overload protection trigger test',
      linkage: 'FR_4.1'
    },

    // Level 5: Software Requirements (SR)
    {
      project_id: PROJECT_ID,
      section_type: 'SoftwareRS',
      section_id: sec610,
      req_id: 'SR_101',
      description: 'Implement visitor detection algorithm (95% accuracy)',
      priority: 'High',
      v_and_v: 'Simulation',
      linkage: 'FR_1.1'
    },
    {
      project_id: PROJECT_ID,
      section_type: 'SoftwareRS',
      section_id: sec610,
      req_id: 'SR_102',
      description: 'Integrate real_time translation API',
      priority: 'High',
      v_and_v: 'API validation',
      linkage: 'FR_2.1'
    },
    {
      project_id: PROJECT_ID,
      section_type: 'SoftwareRS',
      section_id: sec610,
      req_id: 'SR_201',
      description: 'Height_based distance adaptation algo',
      priority: 'High',
      v_and_v: '3D point cloud simulation testing',
      linkage: 'FR_3.1'
    },
    {
      project_id: PROJECT_ID,
      section_type: 'SoftwareRS',
      section_id: sec610,
      req_id: 'SR_208',
      description: 'Skeleton tracking interrupt priority',
      priority: 'High',
      v_and_v: 'Multi_target interference scenario testing',
      linkage: 'FR_4.1'
    }
  ];

  // Delete existing requirements
  console.log('5. Clearing existing requirements...');
  await supabase.from('requirements').delete().eq('project_id', PROJECT_ID);

  // Insert complete requirements set
  console.log(`6. Inserting ${requirementsToSeed.length} interconnected requirements...`);
  const { error: reqInsertErr } = await supabase.from('requirements').insert(requirementsToSeed);
  if (reqInsertErr) throw reqInsertErr;
  console.log('Requirements seeded successfully!');

  console.log('All diagrams and RTM data successfully seeded into database!');
}

main().catch(err => {
  console.error('Fatal error in seed script:', err);
  process.exit(1);
});
