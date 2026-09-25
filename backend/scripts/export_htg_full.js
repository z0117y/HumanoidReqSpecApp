const path = require('path');
const fs = require('fs');
const puppeteer = require('puppeteer');
const { supabase, signInUser, PROJECT_ID } = require('./supabaseHelper');

async function main() {
  console.log('1. Signing in...');
  await signInUser();

  console.log('2. Generating high-resolution digital signature & official company chop via canvas...');
  const browser = await puppeteer.launch({ headless: 'new' });
  const page = await browser.newPage();
  const { sig1, sig2, chopData } = await page.evaluate(() => {
    // Signature 1: Dr. Azlan
    const c1 = document.createElement('canvas');
    c1.width = 300;
    c1.height = 100;
    const ctx1 = c1.getContext('2d');
    ctx1.font = 'italic bold 30px cursive, serif';
    ctx1.fillStyle = '#0f172a';
    ctx1.fillText('Dr. Azlan', 25, 55);
    ctx1.lineWidth = 2.5;
    ctx1.strokeStyle = '#1d4ed8';
    ctx1.beginPath();
    ctx1.moveTo(20, 68);
    ctx1.bezierCurveTo(70, 80, 160, 50, 260, 72);
    ctx1.stroke();
    const sig1 = c1.toDataURL('image/png');

    // Signature 2: Dr. Sarah Jenkins
    const c2 = document.createElement('canvas');
    c2.width = 300;
    c2.height = 100;
    const ctx2 = c2.getContext('2d');
    ctx2.font = 'italic bold 28px cursive, serif';
    ctx2.fillStyle = '#0f172a';
    ctx2.fillText('S. Jenkins', 30, 55);
    ctx2.lineWidth = 2.5;
    ctx2.strokeStyle = '#4338ca';
    ctx2.beginPath();
    ctx2.moveTo(25, 70);
    ctx2.bezierCurveTo(90, 82, 170, 52, 250, 68);
    ctx2.stroke();
    const sig2 = c2.toDataURL('image/png');

    // Official Company Chop / Seal
    const c3 = document.createElement('canvas');
    c3.width = 240;
    c3.height = 240;
    const ctx3 = c3.getContext('2d');

    // Outer circle
    ctx3.lineWidth = 6;
    ctx3.strokeStyle = '#dc2626';
    ctx3.beginPath();
    ctx3.arc(120, 120, 110, 0, Math.PI * 2);
    ctx3.stroke();

    // Inner circle
    ctx3.lineWidth = 2;
    ctx3.beginPath();
    ctx3.arc(120, 120, 100, 0, Math.PI * 2);
    ctx3.stroke();

    // Red Star in Center
    ctx3.fillStyle = '#dc2626';
    ctx3.font = '32px serif';
    ctx3.textAlign = 'center';
    ctx3.textBaseline = 'middle';
    ctx3.fillText('★', 120, 92);

    // Center text
    ctx3.font = 'bold 15px Arial, sans-serif';
    ctx3.fillText('OFFICIALLY', 120, 126);
    ctx3.fillText('APPROVED', 120, 146);

    // Date
    ctx3.font = 'bold 11px Arial, sans-serif';
    ctx3.fillText('2026.09.06', 120, 168);

    // Curved Text at Top
    ctx3.save();
    ctx3.translate(120, 120);
    const text = 'HTG ROBOTICS CORP';
    const radius = 80;
    const angleStep = Math.PI / (text.length + 3);
    const startAngle = -Math.PI / 2 - ((text.length - 1) * angleStep) / 2;

    for (let i = 0; i < text.length; i++) {
      const charAngle = startAngle + i * angleStep;
      ctx3.save();
      ctx3.rotate(charAngle);
      ctx3.translate(0, -radius);
      ctx3.font = 'bold 13px Arial, sans-serif';
      ctx3.fillStyle = '#dc2626';
      ctx3.textAlign = 'center';
      ctx3.fillText(text[i], 0, 0);
      ctx3.restore();
    }
    ctx3.restore();

    const chopData = c3.toDataURL('image/png');
    return { sig1, sig2, chopData };
  });
  await browser.close();
  console.log('Digital signatures & seal generated successfully.');

  console.log('3. Updating approvers in projects table with real signatures and official chop...');
  const approversList = [
    {
      id: 0,
      name: 'Dr. Azlan',
      role: 'Lead Systems Architect',
      signature: sig1,
      chop: chopData,
      signedAt: '2026-09-06'
    },
    {
      id: 1,
      name: 'Dr. Sarah Jenkins',
      role: 'Review Board Chair',
      signature: sig2,
      chop: chopData,
      signedAt: '2026-09-06'
    }
  ];

  const { error: appUpdateErr } = await supabase
    .from('projects')
    .update({ approvers: JSON.stringify(approversList) })
    .eq('project_id', PROJECT_ID);

  if (appUpdateErr) console.warn('Warning updating approvers:', appUpdateErr);
  else console.log('Approvers updated with signature and chop.');

  console.log('4. Seeding revision history and doc identification in document_setup...');
  // Delete existing RevisionHistory and DocIdentification entries
  await supabase
    .from('document_setup')
    .delete()
    .eq('project_id', PROJECT_ID)
    .in('key', ['__REVISION_HISTORY__', '__DOC_META__']);

  const setupRowsToInsert = [
    {
      project_id: PROJECT_ID,
      entry_type: 'Guidance',
      key: '__DOC_META__',
      value: JSON.stringify({
        dateWritten: '2025/07/01',
        dateReviewed: '2026/09/06',
        docStatus: 'Final',
        sectionsChanged: 'Section 3.6.1, Section 3.8.2'
      })
    },
    {
      project_id: PROJECT_ID,
      entry_type: 'Guidance',
      key: '__REVISION_HISTORY__',
      value: JSON.stringify([
        {
          version: 'v1.0',
          description: 'Initial baseline requirements specification release.',
          date: '2025/07/01',
          approvedBy: 'Dr. Azlan, HTG Review Board',
          revisedBy: 'Jack'
        },
        {
          version: 'v1.7',
          description: 'Converted Section 3.6.1 to structured table and added sequence diagrams (SC-1, SC-2, SC-3) to Section 3.8.2.',
          date: '2026/09/06',
          approvedBy: 'Dr. Sarah Jenkins',
          revisedBy: 'Zhen Yu'
        }
      ])
    }
  ];

  const { error: seedErr } = await supabase.from('document_setup').insert(setupRowsToInsert);
  if (seedErr) console.warn('Warning seeding setup rows:', seedErr);
  else console.log('Seeded DocIdentification and RevisionHistory successfully.');

  console.log('5. Fetching project data, sections, requirements, and setup...');
  const [
    { data: project, error: projErr },
    { data: sections, error: secErr },
    { data: requirements, error: reqErr },
    { data: setupItems, error: setupErr }
  ] = await Promise.all([
    supabase.from('projects').select('*').eq('project_id', PROJECT_ID).single(),
    supabase.from('document_sections').select('*').eq('project_id', PROJECT_ID).order('section_id'),
    supabase.from('requirements').select('*').eq('project_id', PROJECT_ID),
    supabase.from('document_setup').select('*').eq('project_id', PROJECT_ID).order('created_at')
  ]);

  if (projErr) throw projErr;
  if (secErr) throw secErr;
  if (reqErr) throw reqErr;
  if (setupErr) throw setupErr;

  console.log(`Loaded ${sections.length} sections, ${requirements.length} requirements, ${setupItems.length} setup items.`);

  // Group requirements by section
  const secIdMap = {};
  sections.forEach(s => {
    secIdMap[s.doc_section] = s.section_id;
  });

  const reqsBySection = {};
  (requirements || []).forEach(r => {
    const secKey = secIdMap[r.section_id] || r.section_id || r.sectionId;
    if (!reqsBySection[secKey]) reqsBySection[secKey] = [];
    reqsBySection[secKey].push({
      reqId: r.req_id || r.reqId,
      description: r.description,
      priority: r.priority,
      vv: r.v_and_v || r.vv,
      v_and_v: r.v_and_v || r.vv,
      linkage: r.linkage
    });
  });

  // Group sections by section_type
  const projectBlocks = {
    BusinessRS: [],
    StakeholderRS: [],
    SystemRS: [],
    SoftwareRS: []
  };

  sections.forEach(s => {
    const type = s.section_type;
    const block = {
      id: s.section_id,
      title: s.title,
      content: s.content || '',
      requirements: reqsBySection[s.section_id] || []
    };
    if (projectBlocks[type]) {
      projectBlocks[type].push(block);
    } else {
      if (type.includes('Business')) projectBlocks.BusinessRS.push(block);
      else if (type.includes('Stakeholder')) projectBlocks.StakeholderRS.push(block);
      else if (type.includes('System')) projectBlocks.SystemRS.push(block);
      else if (type.includes('Software')) projectBlocks.SoftwareRS.push(block);
    }
  });

  // Split setup items
  const complianceList = [];
  const guidanceList = [];
  const glossaryList = [];
  const acronymsList = [];
  const revisionHistory = [];
  let docMeta = null;

  (setupItems || []).forEach(item => {
    if (item.entry_type === 'Compliance' || item.category === 'compliance') {
      complianceList.push({ standardId: item.key || item.key_name, title: item.value || item.description });
    } else if (item.entry_type === 'Guidance' || item.category === 'guidance') {
      if (item.key === '__REVISION_HISTORY__') {
        try {
          const parsed = JSON.parse(item.value);
          if (Array.isArray(parsed)) revisionHistory.push(...parsed);
        } catch (e) {}
      } else if (item.key === '__DOC_META__') {
        try {
          docMeta = JSON.parse(item.value);
        } catch (e) {}
      } else if (item.key && item.key.startsWith('__')) {
        // Internal metadata keys - ignore
      } else {
        guidanceList.push({ guidanceId: item.key || item.key_name, title: item.value || item.description });
      }
    } else if (item.entry_type === 'Glossary' || item.category === 'glossary') {
      glossaryList.push({ term: item.key || item.key_name, definition: item.value || item.description });
    } else if (item.entry_type === 'Acronym' || item.category === 'acronym') {
      acronymsList.push({ acronym: item.key || item.key_name, definition: item.value || item.description });
    }
  });

  const payload = {
    project: {
      name: project.project_name || project.name || 'Humanoid Tourist Guide',
      humanoidName: project.humanoid_name || project.humanoidName || 'HTG',
      acquirer: project.acquirer || 'HTG Tourism Corporation',
      docVersion: project.doc_version || project.docVersion || '1.7',
      releaseDate: project.release_date || project.releaseDate || '2025/7/1',
      writtenBy: project.written_by || project.writtenBy || 'Jack',
      reviewedBy: project.reviewed_by || project.reviewedBy || 'Supervisor Team',
      dateWritten: docMeta?.dateWritten || '2025/7/1',
      dateReviewed: docMeta?.dateReviewed || '2026/09/06',
      docStatus: docMeta?.docStatus || 'Final',
      sectionsChanged: docMeta?.sectionsChanged || 'Section 3.6.1, Section 3.8.2',
      keywords: project.keywords || 'Humanoid, Robot, Tourism, Guide, Requirements Specification, ISO 29148',
      description: project.description || 'Comprehensive Requirement Specification for Humanoid Tourist Guide (HTG)',
      approvers: project.approvers
    },
    projectBlocks,
    complianceList,
    guidanceList,
    glossaryList,
    acronymsList,
    revisionHistory: revisionHistory.length > 0 ? revisionHistory : [
      {
        version: 'v1.0',
        description: 'Initial baseline requirements specification release.',
        date: '2025/07/01',
        approvedBy: 'Dr. Azlan, HTG Review Board',
        revisedBy: 'Jack'
      },
      {
        version: 'v1.7',
        description: 'Converted Section 3.6.1 to structured table and added sequence diagrams (SC-1, SC-2, SC-3) to Section 3.8.2.',
        date: '2026/09/06',
        approvedBy: 'Dr. Sarah Jenkins',
        revisedBy: 'Zhen Yu'
      }
    ],
    exportOptions: {
      details: true,
      glossary: true,
      rtm: true,
      BusinessRS: true,
      StakeholderRS: true,
      SystemRS: true,
      SoftwareRS: true
    }
  };

  console.log('6. Triggering PDF export via Puppeteer...');
  const pdfRes = await fetch('http://127.0.0.1:5000/api/exports/pdf', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload)
  });

  if (!pdfRes.ok) {
    const errText = await pdfRes.text();
    throw new Error(`PDF export failed (${pdfRes.status}): ${errText}`);
  }

  const pdfArrayBuf = await pdfRes.arrayBuffer();
  const pdfBuffer = Buffer.from(pdfArrayBuf);
  const exportsDir = path.resolve(__dirname, '../../exports');
  if (!fs.existsSync(exportsDir)) {
    fs.mkdirSync(exportsDir, { recursive: true });
  }
  const pdfDestPath = path.join(exportsDir, 'HTG_Exported_Report.pdf');
  fs.writeFileSync(pdfDestPath, pdfBuffer);
  console.log(`PDF saved successfully to ${pdfDestPath} (${pdfBuffer.length} bytes).`);

  console.log('7. Triggering DOCX export...');
  const docxRes = await fetch('http://127.0.0.1:5000/api/exports/docx', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload)
  });

  if (!docxRes.ok) {
    const errText = await docxRes.text();
    throw new Error(`DOCX export failed (${docxRes.status}): ${errText}`);
  }

  const docxArrayBuf = await docxRes.arrayBuffer();
  const docxBuffer = Buffer.from(docxArrayBuf);
  const docxDestPath = path.join(exportsDir, 'HTG_Exported_Report.docx');
  fs.writeFileSync(docxDestPath, docxBuffer);
  console.log(`DOCX saved successfully to ${docxDestPath} (${docxBuffer.length} bytes).`);

  console.log('Export process complete!');
}

main().catch(err => {
  console.error('Fatal export error:', err);
  process.exit(1);
});
