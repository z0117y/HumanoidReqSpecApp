const fs = require('fs');
const path = require('path');
const {
  Document,
  Packer,
  Paragraph,
  TextRun,
  Table,
  TableRow,
  TableCell,
  HeadingLevel,
  AlignmentType,
  WidthType,
  BorderStyle
} = require(path.resolve(__dirname, '../node_modules/docx'));

// Colors & Design System
const PRIMARY_COLOR = '1E3A8A'; // Deep Navy
const HEADER_BG = 'F1F5F9'; // Slate 100
const BORDER_COLOR = 'CBD5E1'; // Slate 300

const borderPreset = {
  top: { style: BorderStyle.SINGLE, size: 1, color: BORDER_COLOR },
  bottom: { style: BorderStyle.SINGLE, size: 1, color: BORDER_COLOR },
  left: { style: BorderStyle.SINGLE, size: 1, color: BORDER_COLOR },
  right: { style: BorderStyle.SINGLE, size: 1, color: BORDER_COLOR }
};

const cellPaddingPreset = {
  top: 140,
  bottom: 140,
  left: 180,
  right: 180
};

function createHeading1(text) {
  return new Paragraph({
    text: text,
    heading: HeadingLevel.HEADING_1,
    spacing: { before: 360, after: 140 },
    run: {
      color: PRIMARY_COLOR,
      bold: true,
      size: 28,
      font: 'Calibri'
    }
  });
}

function createHeading2(text) {
  return new Paragraph({
    text: text,
    heading: HeadingLevel.HEADING_2,
    spacing: { before: 240, after: 100 },
    run: {
      color: '334155',
      bold: true,
      size: 24,
      font: 'Calibri'
    }
  });
}

function createParagraph(text, options = {}) {
  return new Paragraph({
    spacing: { after: 120 },
    children: [
      new TextRun({
        text: text,
        size: options.size || 22,
        bold: options.bold || false,
        italics: options.italics || false,
        color: options.color || '1E293B',
        font: 'Calibri'
      })
    ]
  });
}

function createBullet(text, boldPrefix = '') {
  const children = [];
  if (boldPrefix) {
    children.push(new TextRun({ text: boldPrefix + ' ', bold: true, size: 22, font: 'Calibri' }));
  }
  children.push(new TextRun({ text: text, size: 22, font: 'Calibri' }));

  return new Paragraph({
    bullet: { level: 0 },
    spacing: { after: 80 },
    children: children
  });
}

function createCell(content, options = {}) {
  let cellChildren = [];
  if (typeof content === 'string') {
    cellChildren = [
      new Paragraph({
        alignment: options.alignment || AlignmentType.LEFT,
        children: [
          new TextRun({
            text: content,
            bold: options.bold || false,
            size: options.size || 20,
            color: options.color || '1E293B',
            font: 'Calibri'
          })
        ]
      })
    ];
  } else if (Array.isArray(content)) {
    cellChildren = content;
  }

  return new TableCell({
    width: options.width ? { size: options.width, type: WidthType.DXA } : undefined,
    shading: options.shading ? { fill: options.shading } : undefined,
    borders: borderPreset,
    margins: cellPaddingPreset,
    children: cellChildren
  });
}

async function generateAlignedUATDocument() {
  console.log('Generating 6-Module Aligned HumanoidReqSpecApp UAT Document (.docx)...');

  const doc = new Document({
    styles: {
      default: {
        document: {
          run: {
            font: 'Calibri',
            size: 22,
            color: '1E293B'
          }
        }
      }
    },
    sections: [
      {
        properties: {
          page: {
            margin: {
              top: 1440,
              bottom: 1440,
              left: 1440,
              right: 1440
            }
          }
        },
        children: [
          // ── Title Page / Header ──
          new Paragraph({
            alignment: AlignmentType.CENTER,
            spacing: { before: 200, after: 100 },
            children: [
              new TextRun({
                text: 'HumanoidReqSpecApp',
                bold: true,
                size: 40,
                color: PRIMARY_COLOR,
                font: 'Calibri'
              })
            ]
          }),
          new Paragraph({
            alignment: AlignmentType.CENTER,
            spacing: { after: 60 },
            children: [
              new TextRun({
                text: 'Web-Based Platform for Multi-Level Requirement Specification of Humanoid Robots',
                bold: true,
                size: 24,
                color: '475569',
                font: 'Calibri'
              })
            ]
          }),
          new Paragraph({
            alignment: AlignmentType.CENTER,
            spacing: { after: 300 },
            children: [
              new TextRun({
                text: 'Final Year Project (FYP2) — User Acceptance Testing (UAT) Document',
                bold: true,
                size: 22,
                color: '64748B',
                font: 'Calibri'
              })
            ]
          }),

          // Metadata Table
          new Table({
            width: { size: 9360, type: WidthType.DXA },
            rows: [
              new TableRow({
                children: [
                  createCell('Faculty', { bold: true, width: 2200, shading: HEADER_BG }),
                  createCell('Faculty of Computer Science and Information Technology, Universiti Malaya', { width: 7160 })
                ]
              }),
              new TableRow({
                children: [
                  createCell('Prepared By', { bold: true, width: 2200, shading: HEADER_BG }),
                  createCell('Zhen Yu', { width: 7160 })
                ]
              }),
              new TableRow({
                children: [
                  createCell('Supervisor', { bold: true, width: 2200, shading: HEADER_BG }),
                  createCell('Supervisor Team, Department of Software Engineering, UM', { width: 7160 })
                ]
              }),
              new TableRow({
                children: [
                  createCell('Prepared On', { bold: true, width: 2200, shading: HEADER_BG }),
                  createCell('November 2026', { width: 7160 })
                ]
              }),
              new TableRow({
                children: [
                  createCell('System Standard', { bold: true, width: 2200, shading: HEADER_BG }),
                  createCell('ISO/IEC/IEEE 29148:2018 & Humanoid-ReqSpec-Template', { width: 7160 })
                ]
              })
            ]
          }),

          // ── Section 1: Introduction ──
          createHeading1('1. Introduction'),
          createParagraph('This User Acceptance Testing (UAT) document details the testing procedures, scenarios, and results to confirm that all implemented functionalities in HumanoidReqSpecApp meet the functional requirements (FR-1.1 to FR-6.3) and use case specifications (UC-1 to UC-18) established in the Software Requirements Specification (SRS).'),
          createParagraph('The evaluation covers the six (6) core functional modules of HumanoidReqSpecApp across the two system roles: Project Leader and Project Member.'),

          createHeading2('1.1 Core System Modules Covered in UAT'),
          new Table({
            width: { size: 9360, type: WidthType.DXA },
            rows: [
              new TableRow({
                children: [
                  createCell('Module', { bold: true, width: 2800, shading: HEADER_BG }),
                  createCell('Description & Scope', { bold: true, width: 4560, shading: HEADER_BG }),
                  createCell('Associated Use Cases', { bold: true, width: 2000, shading: HEADER_BG })
                ]
              }),
              new TableRow({
                children: [
                  createCell('1. Authentication Module', { bold: true }),
                  createCell('Manages secure user registration, email-verified login, role enforcement (Project Leader vs Member), password reset via token link, and user profile management.'),
                  createCell('UC-1, UC-2, UC-3, UC-4, UC-5')
                ]
              }),
              new TableRow({
                children: [
                  createCell('2. Project Management Module', { bold: true }),
                  createCell('Enables Project Leaders to create and configure projects, select active specification types (BusinessRS, StakeholderRS, SystemRS, SoftwareRS), manage member assignments, and display projects on the dashboard.'),
                  createCell('UC-6, UC-7, UC-8, UC-9')
                ]
              }),
              new TableRow({
                children: [
                  createCell('3. Requirement Management Module', { bold: true }),
                  createCell('The core authoring engine allowing users to create/delete custom sections, compose section narrative using a rich-text editor, add/edit structured requirement items (ID, Description, Priority, V&V, Linkage), manage project glossaries, view writing guidelines, and utilize AI quality checking.'),
                  createCell('UC-10, UC-11, UC-12, UC-13, UC-14, UC-18')
                ]
              }),
              new TableRow({
                children: [
                  createCell('4. Traceability Module', { bold: true }),
                  createCell('Generates and visualizes the dynamic bi-directional Requirements Traceability Matrix (RTM) connecting requirements across Business, Stakeholder, System, and Software levels with automated linkage updates.'),
                  createCell('UC-15')
                ]
              }),
              new TableRow({
                children: [
                  createCell('5. Document Generation Module', { bold: true }),
                  createCell('Compiles and exports the complete specification document into IEEE-standard formatted PDF and DOCX reports with automated Table of Contents, formatted tables, and digital sign-off blocks.'),
                  createCell('UC-16')
                ]
              }),
              new TableRow({
                children: [
                  createCell('6. Feedback Module', { bold: true }),
                  createCell('Provides an integrated feedback mechanism allowing authenticated users to submit quantitative ratings (1–5 scale) and qualitative remarks directly into the database for evaluation.'),
                  createCell('UC-17')
                ]
              })
            ]
          }),

          // ── Section 2: Objectives ──
          createHeading1('2. Objectives'),
          createBullet('To validate system functionality: Ensure that all 6 core modules operate correctly and meet the criteria outlined in Functional Requirements FR-1.1 to FR-6.3.', '•'),
          createBullet('To verify end-to-end specification authoring: Confirm that project creation, requirement entry, parent-child linkage, and document export proceed without errors.', '•'),
          createBullet('To evaluate multi-level traceability: Validate that the RTM accurately maps cross-level dependencies and updates dynamically upon edits.', '•'),
          createBullet('To evaluate usability and user acceptance: Gather usability feedback and ratings to evaluate user satisfaction for Chapter 5 of the thesis.', '•'),

          // ── Section 3: Prerequisites ──
          createHeading1('3. Prerequisites & Environment'),
          createParagraph('Application Access: Web-based application accessible via Google Chrome, Microsoft Edge, Safari, or Firefox.'),
          createParagraph('Testing URL: https://your-vercel-domain.vercel.app (or local test deployment)'),
          createParagraph('Actors Involved: Project Leader (creates projects, manages members) and Project Member (authors requirements, traces dependencies, views RTM, exports reports).'),

          // ── Section 4: Functional Testing ──
          createHeading1('4. Functional Testing (6 Modules)'),

          // Module 1
          createHeading2('Module 1: Authentication Module (UC-1 to UC-5)'),
          new Table({
            width: { size: 9360, type: WidthType.DXA },
            rows: [
              new TableRow({
                children: [
                  createCell('Use Case & Scenario', { bold: true, width: 2200, shading: HEADER_BG }),
                  createCell('Pre-requisites', { bold: true, width: 1800, shading: HEADER_BG }),
                  createCell('Test Steps', { bold: true, width: 2400, shading: HEADER_BG }),
                  createCell('Expected Result', { bold: true, width: 2000, shading: HEADER_BG }),
                  createCell('Status', { bold: true, width: 960, shading: HEADER_BG })
                ]
              }),
              new TableRow({
                children: [
                  createCell('UC-01 (FR-1.1):\nRegister Account'),
                  createCell('New email not registered.'),
                  createCell('1. Go to Register.\n2. Enter username, email, password.\n3. Click Register.'),
                  createCell('Account is registered; verification link dispatched.'),
                  createCell('[  ] Pass\n[  ] Fail')
                ]
              }),
              new TableRow({
                children: [
                  createCell('UC-02 (FR-1.2, FR-1.3):\nLogin & Role Enforcement'),
                  createCell('Registered user exists.'),
                  createCell('1. Go to Login.\n2. Enter credentials.\n3. Click Login.'),
                  createCell('User is authenticated and redirected to Projects Dashboard with proper role.'),
                  createCell('[  ] Pass\n[  ] Fail')
                ]
              }),
              new TableRow({
                children: [
                  createCell('UC-03 (FR-1.4):\nLogout'),
                  createCell('User logged in.'),
                  createCell('1. Click user avatar/logout button.'),
                  createCell('Session is cleared, JWT invalidated, user redirected to Login.'),
                  createCell('[  ] Pass\n[  ] Fail')
                ]
              }),
              new TableRow({
                children: [
                  createCell('UC-04 (FR-1.5, FR-1.6, FR-1.7):\nReset Password'),
                  createCell('Registered email.'),
                  createCell('1. Click "Forgot password" or Profile -> Send Reset Link.\n2. Check email inbox.\n3. Enter new password.'),
                  createCell('Secure single-use link opens reset page; new password is saved.'),
                  createCell('[  ] Pass\n[  ] Fail')
                ]
              }),
              new TableRow({
                children: [
                  createCell('UC-05 (FR-1.8, FR-1.9):\nManage Profile'),
                  createCell('User logged in.'),
                  createCell('1. Go to Profile Settings.\n2. Update display name / bio.\n3. In Change Email, enter new email and click Send Change Link.'),
                  createCell('Profile details save; email change link is sent to target inbox.'),
                  createCell('[  ] Pass\n[  ] Fail')
                ]
              })
            ]
          }),

          // Module 2
          createHeading2('Module 2: Project Management Module (UC-6 to UC-9)'),
          new Table({
            width: { size: 9360, type: WidthType.DXA },
            rows: [
              new TableRow({
                children: [
                  createCell('Use Case & Scenario', { bold: true, width: 2200, shading: HEADER_BG }),
                  createCell('Pre-requisites', { bold: true, width: 1800, shading: HEADER_BG }),
                  createCell('Test Steps', { bold: true, width: 2400, shading: HEADER_BG }),
                  createCell('Expected Result', { bold: true, width: 2000, shading: HEADER_BG }),
                  createCell('Status', { bold: true, width: 960, shading: HEADER_BG })
                ]
              }),
              new TableRow({
                children: [
                  createCell('UC-06 (FR-2.1, FR-2.2):\nCreate Project & Select Types'),
                  createCell('Logged in as Project Leader.'),
                  createCell('1. Click "Create Project".\n2. Enter Project Name, Model.\n3. Select specification types.\n4. Click Create.'),
                  createCell('Project is initialized with selected tabs and leader assigned.'),
                  createCell('[  ] Pass\n[  ] Fail')
                ]
              }),
              new TableRow({
                children: [
                  createCell('UC-07 (FR-2.3):\nEdit Project Details'),
                  createCell('Project Leader role.'),
                  createCell('1. Click Project Settings.\n2. Update release date, version, or description.\n3. Save.'),
                  createCell('Project metadata updates in database and updates Table 1.1.'),
                  createCell('[  ] Pass\n[  ] Fail')
                ]
              }),
              new TableRow({
                children: [
                  createCell('UC-08 (FR-2.4):\nView Assigned Projects'),
                  createCell('Authenticated user.'),
                  createCell('1. Open Dashboard.\n2. Review listed projects.'),
                  createCell('Displays all projects created by or assigned to the user.'),
                  createCell('[  ] Pass\n[  ] Fail')
                ]
              }),
              new TableRow({
                children: [
                  createCell('UC-09 (FR-2.5, FR-2.6):\nManage Project Members'),
                  createCell('Project Leader role.'),
                  createCell('1. In project view, click Members modal.\n2. Add user by email.\n3. Remove a member.'),
                  createCell('New member is added to project_members; permissions apply.'),
                  createCell('[  ] Pass\n[  ] Fail')
                ]
              })
            ]
          }),

          // Module 3
          createHeading2('Module 3: Requirement Management Module (UC-10 to UC-14, UC-18)'),
          new Table({
            width: { size: 9360, type: WidthType.DXA },
            rows: [
              new TableRow({
                children: [
                  createCell('Use Case & Scenario', { bold: true, width: 2200, shading: HEADER_BG }),
                  createCell('Pre-requisites', { bold: true, width: 1800, shading: HEADER_BG }),
                  createCell('Test Steps', { bold: true, width: 2400, shading: HEADER_BG }),
                  createCell('Expected Result', { bold: true, width: 2000, shading: HEADER_BG }),
                  createCell('Status', { bold: true, width: 960, shading: HEADER_BG })
                ]
              }),
              new TableRow({
                children: [
                  createCell('UC-10 (FR-3.1, FR-3.2):\nCreate Custom Section'),
                  createCell('Active project open.'),
                  createCell('1. In section outline, click "Add Custom Section".\n2. Enter section title.'),
                  createCell('New subsection is added with hierarchical numbering (e.g. 3.1.1).'),
                  createCell('[  ] Pass\n[  ] Fail')
                ]
              }),
              new TableRow({
                children: [
                  createCell('UC-11 (FR-3.5, FR-3.6):\nEdit Section Narrative'),
                  createCell('Section selected.'),
                  createCell('1. In Rich-Text Editor, type prose, insert table/image.\n2. Click Save.'),
                  createCell('Content persists cleanly in block database record.'),
                  createCell('[  ] Pass\n[  ] Fail')
                ]
              }),
              new TableRow({
                children: [
                  createCell('UC-12 (FR-3.7):\nDelete / Disable Section'),
                  createCell('Project Leader.'),
                  createCell('1. Click disable/delete toggle on section.\n2. Confirm warning modal.'),
                  createCell('Section is disabled; sequential renumbering updates remaining sections.'),
                  createCell('[  ] Pass\n[  ] Fail')
                ]
              }),
              new TableRow({
                children: [
                  createCell('UC-13 (FR-3.8, FR-3.9, FR-3.10):\nManage Glossary & References'),
                  createCell('Project open.'),
                  createCell('1. Go to "Glossary & References" tab.\n2. Add Term, Acronym, and Guidance reference.'),
                  createCell('Entries are saved and rendered in the project glossary table.'),
                  createCell('[  ] Pass\n[  ] Fail')
                ]
              }),
              new TableRow({
                children: [
                  createCell('UC-14 (FR-3.11):\nView Guidelines'),
                  createCell('Section active.'),
                  createCell('1. Click "Template Handbook" button on top toolbar.'),
                  createCell('Handbook drawer slides open showing official IEEE 29148 guidance for that section.'),
                  createCell('[  ] Pass\n[  ] Fail')
                ]
              }),
              new TableRow({
                children: [
                  createCell('UC-18 (FR-3.3, FR-3.4):\nManage Requirement Items & AI Check'),
                  createCell('Section with requirement table.'),
                  createCell('1. Click "Add Requirement".\n2. Enter description with subjective word ("walk fast").\n3. Select Priority, V&V.\n4. Save.'),
                  createCell('Item receives auto ID (BR_1, SyR_101); AI badge flags ambiguity and recommends metric.'),
                  createCell('[  ] Pass\n[  ] Fail')
                ]
              })
            ]
          }),

          // Module 4
          createHeading2('Module 4: Traceability Module (UC-15)'),
          new Table({
            width: { size: 9360, type: WidthType.DXA },
            rows: [
              new TableRow({
                children: [
                  createCell('Use Case & Scenario', { bold: true, width: 2200, shading: HEADER_BG }),
                  createCell('Pre-requisites', { bold: true, width: 1800, shading: HEADER_BG }),
                  createCell('Test Steps', { bold: true, width: 2400, shading: HEADER_BG }),
                  createCell('Expected Result', { bold: true, width: 2000, shading: HEADER_BG }),
                  createCell('Status', { bold: true, width: 960, shading: HEADER_BG })
                ]
              }),
              new TableRow({
                children: [
                  createCell('UC-15 (FR-4.1, FR-4.2):\nView & Dynamic Update of RTM'),
                  createCell('Requirements exist across levels.'),
                  createCell('1. Link a System requirement to a Stakeholder requirement.\n2. Navigate to "RTM Matrix" tab.\n3. Modify the linkage.'),
                  createCell('The RTM matrix renders all bi-directional linkages and automatically updates upon changes.'),
                  createCell('[  ] Pass\n[  ] Fail')
                ]
              })
            ]
          }),

          // Module 5
          createHeading2('Module 5: Document Generation Module (UC-16)'),
          new Table({
            width: { size: 9360, type: WidthType.DXA },
            rows: [
              new TableRow({
                children: [
                  createCell('Use Case & Scenario', { bold: true, width: 2200, shading: HEADER_BG }),
                  createCell('Pre-requisites', { bold: true, width: 1800, shading: HEADER_BG }),
                  createCell('Test Steps', { bold: true, width: 2400, shading: HEADER_BG }),
                  createCell('Expected Result', { bold: true, width: 2000, shading: HEADER_BG }),
                  createCell('Status', { bold: true, width: 960, shading: HEADER_BG })
                ]
              }),
              new TableRow({
                children: [
                  createCell('UC-16 (FR-5.1, FR-5.2, FR-5.4):\nExport Structured PDF Report'),
                  createCell('Active project with populated sections.'),
                  createCell('1. Click Export -> "Export to PDF".\n2. Inspect the downloaded file.'),
                  createCell('PDF downloads with Title Page, Table of Contents, formatted tables, and digital sign-off blocks.'),
                  createCell('[  ] Pass\n[  ] Fail')
                ]
              }),
              new TableRow({
                children: [
                  createCell('UC-16 (FR-5.3):\nExport Editable DOCX Report'),
                  createCell('Active project.'),
                  createCell('1. Click Export -> "Export to DOCX".\n2. Open in Microsoft Word.'),
                  createCell('Microsoft Word file downloads cleanly with preserved heading hierarchy and editable tables.'),
                  createCell('[  ] Pass\n[  ] Fail')
                ]
              })
            ]
          }),

          // Module 6
          createHeading2('Module 6: Feedback Module (UC-17)'),
          new Table({
            width: { size: 9360, type: WidthType.DXA },
            rows: [
              new TableRow({
                children: [
                  createCell('Use Case & Scenario', { bold: true, width: 2200, shading: HEADER_BG }),
                  createCell('Pre-requisites', { bold: true, width: 1800, shading: HEADER_BG }),
                  createCell('Test Steps', { bold: true, width: 2400, shading: HEADER_BG }),
                  createCell('Expected Result', { bold: true, width: 2000, shading: HEADER_BG }),
                  createCell('Status', { bold: true, width: 960, shading: HEADER_BG })
                ]
              }),
              new TableRow({
                children: [
                  createCell('UC-17 (FR-6.1, FR-6.2, FR-6.3):\nSubmit Usability Feedback'),
                  createCell('Authenticated user.'),
                  createCell('1. Go to /feedback (or Profile -> Give Feedback).\n2. Select 1–5 star ratings for Usability, Design, Features.\n3. Enter text comment.\n4. Click Submit.'),
                  createCell('Feedback record with ratings and timestamp is inserted into the Supabase feedback table.'),
                  createCell('[  ] Pass\n[  ] Fail')
                ]
              })
            ]
          }),

          // ── Section 5: Non-Functional Testing ──
          createHeading1('5. Non-Functional Testing'),
          createParagraph('Rating Scale: 5 - Very Satisfied | 4 - Satisfied | 3 - Neutral | 2 - Dissatisfied | 1 - Very Dissatisfied'),
          new Table({
            width: { size: 9360, type: WidthType.DXA },
            rows: [
              new TableRow({
                children: [
                  createCell('Evaluation Aspect', { bold: true, width: 4200, shading: HEADER_BG }),
                  createCell('Tester Rating (1–5)', { bold: true, width: 2360, shading: HEADER_BG }),
                  createCell('Observations & Remarks', { bold: true, width: 2800, shading: HEADER_BG })
                ]
              }),
              new TableRow({
                children: [
                  createCell('Portability & Responsiveness:\nVerify that the web interface automatically adjusts to laptop and desktop screens without overlapping controls, and supports dark/light mode switching.'),
                  createCell('[  ] 5 - Very Satisfied\n[  ] 4 - Satisfied\n[  ] 3 - Neutral\n[  ] 2 - Dissatisfied\n[  ] 1 - Very Dissatisfied'),
                  createCell('')
                ]
              }),
              new TableRow({
                children: [
                  createCell('Usability:\nEvaluate how easy it is for an engineer to navigate between the 4 specification levels, author requirements, and view the RTM without requiring complex training.'),
                  createCell('[  ] 5 - Very Satisfied\n[  ] 4 - Satisfied\n[  ] 3 - Neutral\n[  ] 2 - Dissatisfied\n[  ] 1 - Very Dissatisfied'),
                  createCell('')
                ]
              }),
              new TableRow({
                children: [
                  createCell('Performance:\nVerify that pages load within 2–3 seconds, editor autosave is responsive, and document exports generate without browser timeouts.'),
                  createCell('[  ] 5 - Very Satisfied\n[  ] 4 - Satisfied\n[  ] 3 - Neutral\n[  ] 2 - Dissatisfied\n[  ] 1 - Very Dissatisfied'),
                  createCell('')
                ]
              })
            ]
          }),

          // ── Section 6: Scenario Testing ──
          createHeading1('6. Scenario Testing (End-to-End User Flow)'),
          createParagraph('Flow: End-to-End Specification Authoring, Traceability Verification & Export'),
          new Table({
            width: { size: 9360, type: WidthType.DXA },
            rows: [
              new TableRow({
                children: [
                  createCell('No.', { bold: true, width: 800, shading: HEADER_BG }),
                  createCell('Test Item / Action', { bold: true, width: 4560, shading: HEADER_BG }),
                  createCell('Expected Result', { bold: true, width: 2800, shading: HEADER_BG }),
                  createCell('Actual Result', { bold: true, width: 1200, shading: HEADER_BG })
                ]
              }),
              new TableRow({
                children: [
                  createCell('1'),
                  createCell('User navigates to Login and authenticates with credentials'),
                  createCell('Redirects to Projects Dashboard'),
                  createCell('[  ] PASS\n[  ] FAIL')
                ]
              }),
              new TableRow({
                children: [
                  createCell('2'),
                  createCell('User opens the "Humanoid Tourist Guide" project'),
                  createCell('Project Details and 4-level navigation load successfully'),
                  createCell('[  ] PASS\n[  ] FAIL')
                ]
              }),
              new TableRow({
                children: [
                  createCell('3'),
                  createCell('User navigates to BusinessRS -> Section 3.6.2 and adds requirement BR_3'),
                  createCell('Requirement row is saved and visible in tabular format'),
                  createCell('[  ] PASS\n[  ] FAIL')
                ]
              }),
              new TableRow({
                children: [
                  createCell('4'),
                  createCell('User navigates to SystemRS -> Section 5.5.3 and links requirement to BR_3'),
                  createCell('Linkage dropdown records parent; badge updates'),
                  createCell('[  ] PASS\n[  ] FAIL')
                ]
              }),
              new TableRow({
                children: [
                  createCell('5'),
                  createCell('User navigates to RTM Matrix tab to inspect bi-directional mapping'),
                  createCell('Matrix shows cross-level relationship from Business to System'),
                  createCell('[  ] PASS\n[  ] FAIL')
                ]
              }),
              new TableRow({
                children: [
                  createCell('6'),
                  createCell('User clicks Export -> Export to PDF'),
                  createCell('SRS document compiles and downloads as formatted PDF'),
                  createCell('[  ] PASS\n[  ] FAIL')
                ]
              }),
              new TableRow({
                children: [
                  createCell('7'),
                  createCell('User visits /feedback and submits a usability rating'),
                  createCell('Feedback confirmation appears; record saved in database'),
                  createCell('[  ] PASS\n[  ] FAIL')
                ]
              })
            ]
          }),

          // ── Section 7: Acceptance Sign-Off ──
          createHeading1('7. Sign Off'),
          createParagraph('Acceptance Sign-Off:'),
          createParagraph('Authorized Signature: _____________________________________________'),
          createParagraph('Name: ___________________________________________________________'),
          createParagraph('Position / Role: __________________________________________________'),
          createParagraph('Organization: ___________________________________________________'),
          createParagraph('Date: ___________________________________________________________'),
          createParagraph(''),
          createParagraph('Tester Verdict: [   ] ACCEPTED      [   ] ACCEPTED WITH MINOR NOTES      [   ] REJECTED')
        ]
      }
    ]
  });

  const buffer = await Packer.toBuffer(doc);
  const outputPath = path.resolve(__dirname, '../../HumanoidReqSpecApp_UAT_Report.docx');
  fs.writeFileSync(outputPath, buffer);
  console.log(`Aligned 6-Module UAT Document successfully written to: ${outputPath}`);
}

generateAlignedUATDocument().catch(err => {
  console.error('Error generating aligned UAT docx:', err);
  process.exit(1);
});
