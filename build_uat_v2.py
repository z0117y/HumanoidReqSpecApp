# -*- coding: utf-8 -*-
"""
Generate UAT Document V2:
1. Fixes the 'Logged in as Project Leader' wording:
   - Clarifies that roles are project-level (any authenticated user can create a project and becomes its Leader/Owner)
   - Pre-requisites updated to 'Authenticated user' and 'Authenticated user (Project Owner of target project)'
   - Section 4: '4. Functional Testing: Project Leader Scope (Project Creator / Owner)'
   - Section 5: '5. Functional Testing: Project Member Scope (Collaborator / Reviewer)'
2. Objectives in Section 2: Formulated with exact 6 project objectives (OBJ-1 to OBJ-6) from Report & Viva 1
3. Strictly adheres to:
   - Times New Roman, Size 12 body font
   - All black text (RGB 0,0,0)
   - Grey table headers (#E5E7EB) with bold black text
   - Normal margins (1.0 inch all around)
   - Clickable Table of Contents with internal bookmarks
   - Page organization (Cover on Page 1, TOC on Page 2, 1.0 on Page 3, 2.0 & 3.0 on Page 4, 4.0 on Page 5, etc.)
   - cantSplit on table rows
"""

import os
import docx
from docx.shared import Inches, Pt, RGBColor
from docx.enum.text import WD_ALIGN_PARAGRAPH, WD_TAB_ALIGNMENT, WD_TAB_LEADER
from docx.enum.table import WD_TABLE_ALIGNMENT
from docx.oxml import OxmlElement, parse_xml
from docx.oxml.ns import nsdecls, qn

doc = docx.Document()

# Set Normal Margins (1.0 in on all 4 sides)
for s in doc.sections:
    s.top_margin = Inches(1.0)
    s.bottom_margin = Inches(1.0)
    s.left_margin = Inches(1.0)
    s.right_margin = Inches(1.0)

COLOR_BLACK = RGBColor(0, 0, 0)
HEX_GREY_HEADER = 'E5E7EB'      # Clean professional grey
HEX_ALT_ROW = 'F9FAFB'          # Very subtle alternating row
HEX_BORDER = '9CA3AF'           # Border color (slate grey)

def set_cell_shading(cell, color_hex):
    shd = parse_xml(f'<w:shd {nsdecls("w")} w:fill="{color_hex}"/>')
    cell._tc.get_or_add_tcPr().append(shd)

def set_cell_margins(cell, top=120, bottom=120, left=140, right=140):
    tcPr = cell._tc.get_or_add_tcPr()
    tcMar = OxmlElement('w:tcMar')
    for m, val in [('w:top', top), ('w:bottom', bottom), ('w:left', left), ('w:right', right)]:
        node = OxmlElement(m)
        node.set(qn('w:w'), str(val))
        node.set(qn('w:type'), 'dxa')
        tcMar.append(node)
    tcPr.append(tcMar)

def set_table_borders(table):
    tblPr = table._tbl.tblPr
    borders = parse_xml(f'''
        <w:tblBorders {nsdecls("w")}>
            <w:top w:val="single" w:sz="4" w:space="0" w:color="{HEX_BORDER}"/>
            <w:bottom w:val="single" w:sz="6" w:space="0" w:color="{HEX_BORDER}"/>
            <w:left w:val="none"/>
            <w:right w:val="none"/>
            <w:insideH w:val="single" w:sz="4" w:space="0" w:color="{HEX_BORDER}"/>
            <w:insideV w:val="none"/>
        </w:tblBorders>
    ''')
    tblPr.append(borders)

def make_row_cant_split(row):
    trPr = row._tr.get_or_add_trPr()
    trPr.append(parse_xml(f'<w:cantSplit {nsdecls("w")}/>'))

def make_header_repeat(row):
    trPr = row._tr.get_or_add_trPr()
    trPr.append(parse_xml(f'<w:tblHeader {nsdecls("w")}/>'))

def add_bookmark(paragraph, bm_id, bm_name):
    bm_start = parse_xml(f'<w:bookmarkStart {nsdecls("w")} w:id="{bm_id}" w:name="{bm_name}"/>')
    bm_end = parse_xml(f'<w:bookmarkEnd {nsdecls("w")} w:id="{bm_id}"/>')
    paragraph._p.insert(0, bm_start)
    paragraph._p.append(bm_end)

def add_toc_item(title, page_str, bm_name):
    p = doc.add_paragraph()
    p.paragraph_format.space_before = Pt(3)
    p.paragraph_format.space_after = Pt(3)
    p.paragraph_format.line_spacing = 1.15
    p.paragraph_format.tab_stops.add_tab_stop(Inches(6.5), WD_TAB_ALIGNMENT.RIGHT, WD_TAB_LEADER.DOTS)
    
    clean_title = title.replace('&', '&amp;').replace('<', '&lt;').replace('>', '&gt;')
    hl_xml = (
        f'<w:hyperlink {nsdecls("w")} w:anchor="{bm_name}">'
        f'<w:r><w:rPr><w:rFonts w:ascii="Times New Roman" w:hAnsi="Times New Roman"/><w:color w:val="000000"/><w:sz w:val="24"/></w:rPr><w:t>{clean_title}</w:t></w:r>'
        f'<w:r><w:rPr><w:rFonts w:ascii="Times New Roman" w:hAnsi="Times New Roman"/><w:color w:val="000000"/><w:sz w:val="24"/></w:rPr><w:tab/><w:t>{page_str}</w:t></w:r>'
        f'</w:hyperlink>'
    )
    p._p.append(parse_xml(hl_xml))
    return p

def create_table(headers, data, col_widths=None):
    table = doc.add_table(rows=len(data) + 1, cols=len(headers))
    table.alignment = WD_TABLE_ALIGNMENT.CENTER
    table.autofit = False
    set_table_borders(table)

    # Header Row
    hdr_row = table.rows[0]
    make_row_cant_split(hdr_row)
    make_header_repeat(hdr_row)
    for i, title in enumerate(headers):
        cell = hdr_row.cells[i]
        cell.text = title
        set_cell_shading(cell, HEX_GREY_HEADER)
        set_cell_margins(cell, top=140, bottom=140, left=140, right=140)
        p = cell.paragraphs[0]
        p.alignment = WD_ALIGN_PARAGRAPH.LEFT
        for r in p.runs:
            r.font.name = 'Times New Roman'
            r.font.size = Pt(10.5)
            r.font.bold = True
            r.font.color.rgb = COLOR_BLACK

    # Data Rows
    for r_idx, row_data in enumerate(data):
        row = table.rows[r_idx + 1]
        make_row_cant_split(row)
        bg_hex = HEX_ALT_ROW if r_idx % 2 == 1 else 'FFFFFF'
        for c_idx, val in enumerate(row_data):
            cell = row.cells[c_idx]
            cell.text = str(val)
            set_cell_shading(cell, bg_hex)
            set_cell_margins(cell, top=100, bottom=100, left=120, right=120)
            p = cell.paragraphs[0]
            p.paragraph_format.space_after = Pt(0)
            p.paragraph_format.line_spacing = 1.05
            p.alignment = WD_ALIGN_PARAGRAPH.CENTER if (headers[c_idx] in ['Pass/Fail', 'Actual Result (Pass/Fail)', 'Status', 'No.']) else WD_ALIGN_PARAGRAPH.LEFT
            for r in p.runs:
                r.font.name = 'Times New Roman'
                r.font.size = Pt(10)
                r.font.color.rgb = COLOR_BLACK
                if str(val) in ['Pass', 'PASS']:
                    r.font.bold = True

    if col_widths:
        for row in table.rows:
            for c_idx, w in enumerate(col_widths):
                row.cells[c_idx].width = Inches(w)

    doc.add_paragraph().paragraph_format.space_after = Pt(6)
    return table

def add_p(text, bold_prefix=None, italic=False):
    p = doc.add_paragraph()
    p.paragraph_format.space_before = Pt(0)
    p.paragraph_format.space_after = Pt(6)
    p.paragraph_format.line_spacing = 1.15
    if bold_prefix:
        r_pre = p.add_run(bold_prefix)
        r_pre.font.name = 'Times New Roman'
        r_pre.font.size = Pt(12)
        r_pre.font.bold = True
        r_pre.font.color.rgb = COLOR_BLACK
    r = p.add_run(text)
    r.font.name = 'Times New Roman'
    r.font.size = Pt(12)
    r.font.italic = italic
    r.font.color.rgb = COLOR_BLACK
    return p

def add_bullet(text, bold_prefix=None):
    p = doc.add_paragraph(style='List Bullet')
    p.paragraph_format.space_before = Pt(0)
    p.paragraph_format.space_after = Pt(4)
    p.paragraph_format.line_spacing = 1.15
    if bold_prefix:
        r_pre = p.add_run(bold_prefix)
        r_pre.font.name = 'Times New Roman'
        r_pre.font.size = Pt(12)
        r_pre.font.bold = True
        r_pre.font.color.rgb = COLOR_BLACK
    r = p.add_run(text)
    r.font.name = 'Times New Roman'
    r.font.size = Pt(12)
    r.font.color.rgb = COLOR_BLACK
    return p

def add_h(level, text, bm_id=None, bm_name=None):
    p = doc.add_paragraph()
    p.paragraph_format.keep_with_next = True
    if bm_id and bm_name:
        add_bookmark(p, bm_id, bm_name)
    run = p.add_run(text)
    run.font.name = 'Times New Roman'
    run.font.bold = True
    run.font.color.rgb = COLOR_BLACK
    if level == 1:
        p.paragraph_format.space_before = Pt(16)
        p.paragraph_format.space_after = Pt(8)
        run.font.size = Pt(15)
    elif level == 2:
        p.paragraph_format.space_before = Pt(14)
        p.paragraph_format.space_after = Pt(6)
        run.font.size = Pt(13)
    elif level == 3:
        p.paragraph_format.space_before = Pt(10)
        p.paragraph_format.space_after = Pt(4)
        run.font.size = Pt(12)
    return p

# ==============================================================================
# PAGE 1: STANDALONE COVER PAGE
# ==============================================================================
p_space = doc.add_paragraph()
p_space.paragraph_format.space_before = Pt(120)

p_title = doc.add_paragraph()
p_title.paragraph_format.space_after = Pt(12)
p_title.paragraph_format.alignment = WD_ALIGN_PARAGRAPH.CENTER
r_t = p_title.add_run("HUMANOID ROBOTICS REQUIREMENT SPECIFICATION PLATFORM\n(HumanoidReqSpecApp)")
r_t.font.name = 'Times New Roman'
r_t.font.size = Pt(20)
r_t.font.bold = True
r_t.font.color.rgb = COLOR_BLACK

p_type = doc.add_paragraph()
p_type.paragraph_format.space_after = Pt(40)
p_type.paragraph_format.alignment = WD_ALIGN_PARAGRAPH.CENTER
r_ty = p_type.add_run("FINAL YEAR PROJECT (ACADEMIC PROJECT II)\nUSER ACCEPTANCE TESTING (UAT) DOCUMENT")
r_ty.font.name = 'Times New Roman'
r_ty.font.size = Pt(14)
r_ty.font.bold = True
r_ty.font.color.rgb = COLOR_BLACK

p_meta1 = doc.add_paragraph()
p_meta1.paragraph_format.space_after = Pt(6)
p_meta1.paragraph_format.alignment = WD_ALIGN_PARAGRAPH.CENTER
r_m1 = p_meta1.add_run("Prepared On: February 2026")
r_m1.font.name = 'Times New Roman'
r_m1.font.size = Pt(12)
r_m1.font.bold = True
r_m1.font.color.rgb = COLOR_BLACK

p_meta2 = doc.add_paragraph()
p_meta2.paragraph_format.space_after = Pt(6)
p_meta2.paragraph_format.alignment = WD_ALIGN_PARAGRAPH.CENTER
r_m2 = p_meta2.add_run("Prepared By:\nTan Zhen Yu\nFaculty of Computer Science and Information Technology\nUniversiti Malaya")
r_m2.font.name = 'Times New Roman'
r_m2.font.size = Pt(12)
r_m2.font.color.rgb = COLOR_BLACK

p_meta3 = doc.add_paragraph()
p_meta3.paragraph_format.space_before = Pt(24)
p_meta3.paragraph_format.alignment = WD_ALIGN_PARAGRAPH.CENTER
r_m3 = p_meta3.add_run("Collaborating Organization:\nEUREKA Robotics Centre (UK)")
r_m3.font.name = 'Times New Roman'
r_m3.font.size = Pt(12)
r_m3.font.italic = True
r_m3.font.color.rgb = COLOR_BLACK

# End of Page 1
doc.add_page_break()

# ==============================================================================
# PAGE 2: STANDALONE CLICKABLE TABLE OF CONTENTS
# ==============================================================================
add_h(1, "Table of Contents", 100, "toc_head")

add_toc_item("1. Introduction", "3", "sec_1")
add_toc_item("2. Objectives", "4", "sec_2")
add_toc_item("3. Prerequisite", "4", "sec_3")
add_toc_item("4. Functional Testing: Project Leader Scope (Project Creator / Owner)", "5", "sec_4")
add_toc_item("    4.1 Authentication Module", "5", "sec_4_1")
add_toc_item("    4.2 Project Management Module", "6", "sec_4_2")
add_toc_item("    4.3 Requirement Management Module", "7", "sec_4_3")
add_toc_item("    4.4 Traceability Module (RTM)", "8", "sec_4_4")
add_toc_item("    4.5 Document Generation Module", "9", "sec_4_5")
add_toc_item("    4.6 Feedback & Collaboration Module", "10", "sec_4_6")
add_toc_item("5. Functional Testing: Project Member Scope (Collaborator / Reviewer)", "11", "sec_5")
add_toc_item("6. Non Functional Module", "12", "sec_6")
add_toc_item("7. Scenario Testing", "13", "sec_7")
add_toc_item("8. Acceptance Sign Off", "15", "sec_8")

# End of Page 2
doc.add_page_break()

# ==============================================================================
# PAGE 3: 1.0 INTRODUCTION & MODULE OVERVIEW
# ==============================================================================
add_h(1, "1. Introduction", 101, "sec_1")
add_p("The User Acceptance Testing (UAT) document details the testing procedures, scenarios, and results to confirm that all implemented functionalities meet the robotics requirements specification standards and functional requirements agreed upon with our collaborator, the EUREKA Robotics Centre (UK). During UAT, stakeholders and domain evaluators assess whether the requirements defined in earlier phases have been successfully fulfilled.")
add_p("Here are the modules that are evaluated in this UAT:")

create_table(
    ["Module", "Description"],
    [
        ["Authentication Module", "Controls system security through User Management, credential login via Supabase Authentication, password resets, and Role-Based Access Control (RBAC) distinguishing Project Leaders and Project Members at the project level."],
        ["Project Management Module", "Handles the creation, configuration, and maintenance of humanoid specification projects. Any authenticated user can create a project (becoming its Project Leader), configure active specification types, and assign project members."],
        ["Requirement Management Module", "The central authoring environment providing a hierarchical custom section builder (e.g. 3.1.2), TipTap rich-text editor, tabular requirement items (Req ID, Description, Priority, V&V, Linkage), Glossary/Reference management, and contextual guideline tooltips."],
        ["Traceability Module (RTM)", "Generates a dynamic Requirements Traceability Matrix (RTM) visualizing cross-level requirement relationships (BusinessRS <-> StakeholderRS <-> SystemRS <-> SoftwareRS) and automatically detecting orphan requirements."],
        ["Document Generation Module", "The compilation engine that formats and exports live specification databases into standardized Microsoft Word (.docx) and Portable Document Format (.pdf) files complying with the Humanoid-ReqSpec-Template."],
        ["Feedback & Collaboration Module", "An integrated communication channel allowing evaluators and collaborators to submit free-text critiques and 1-to-5 numeric usability ratings, persisted with timestamps for evaluation analysis."],
        ["Non Functional Modules", "Evaluates system quality attributes including usability, portability across device displays, and system performance/auto-saving responsiveness."]
    ],
    [2.0, 4.5]
)

# End of Section 1
doc.add_page_break()

# ==============================================================================
# PAGE 4: 2.0 OBJECTIVES & 3.0 PREREQUISITE
# ==============================================================================
add_h(1, "2. Objectives", 102, "sec_2")
add_p("The primary objective of this User Acceptance Testing (UAT) is to evaluate and validate the fulfillment of the six project objectives defined in Chapter 1.3 of the final thesis report and presented during Viva 1:")
add_bullet("Build a web platform that supports structured SRS creation across BusinessRS, StakeholderRS, SystemRS and SoftwareRS, aligned with the Humanoid-ReqSpec-Template (He et al., 2025).", "OBJ-1 (Structured SRS Creation): ")
add_bullet("Implement role-based access control (RBAC) that separates Project Leader and Project Member capabilities for collaborative authorship within a defined project scope.", "OBJ-2 (Role-Based Access Control): ")
add_bullet("Design a user-friendly interface usable without prior training, targeting a mean usability rating of at least 4 out of 5 through the integrated feedback module.", "OBJ-3 (User-Friendly Interface): ")
add_bullet("Provide requirement traceability through an auto-generated Requirements Traceability Matrix (RTM) that visualises cross-level requirement relationships.", "OBJ-4 (Requirement Traceability): ")
add_bullet("Generate SRS exports in PDF and DOCX that conform directly to the Humanoid-ReqSpec-Template layout, with no manual reformatting.", "OBJ-5 (SRS Document Export): ")
add_bullet("Evaluate usability and functional adequacy through iterative prototype evaluation and user feedback collection with external collaborators.", "OBJ-6 (Collaborator Evaluation): ")

doc.add_paragraph().paragraph_format.space_after = Pt(10)

add_h(1, "3. Prerequisite", 103, "sec_3")
add_p("The project is deployed and hosted as a web application. Evaluators can access the application through modern web browsers including Google Chrome (v120+), Microsoft Edge, and Mozilla Firefox.", bold_prefix="Web Application Platform: ")
add_p("Production Deployment URL: https://humanoid-req-spec-app.vercel.app\nLocal Development Staging URL: http://localhost:5173", bold_prefix="System Access Links: ")
add_p("Any registered user can sign in. When a user creates a project, they automatically hold Project Leader permissions for that project. When invited by another owner, they hold Project Member permissions.", bold_prefix="Account Roles & Access: ")

# End of Page 4
doc.add_page_break()

# ==============================================================================
# PAGE 5: 4.0 FUNCTIONAL TESTING: PROJECT LEADER SCOPE - AUTHENTICATION
# ==============================================================================
add_h(1, "4. Functional Testing: Project Leader Scope (Project Creator / Owner)", 104, "sec_4")
add_p("Note on Role-Based Access Control (RBAC): In HumanoidReqSpecApp, roles are scoped at the project level rather than the global account level. Any authenticated user can create a new specification project and automatically assumes the Project Leader (Owner) role for that project, granting full management authority. When assigned to projects created by other users, the user operates under Project Member permissions.", italic=True)

add_h(3, "4.1 Authentication Module", 106, "sec_4_1")
create_table(
    ["Test Scenario", "Pre-requisites", "Test Steps", "Expected Result", "Pass/Fail"],
    [
        [
            "Verify user registration with Supabase email verification (FR-1.1 / UC-01)",
            "Unregistered user email",
            "1. Navigate to /register\n2. Enter Username, Email, and Password\n3. Click Register\n4. Inspect verification email",
            "User account created; Supabase confirmation email delivered; account activated upon clicking link",
            "Pass"
        ],
        [
            "Verify login and dashboard redirection (FR-1.2 / UC-02)",
            "Registered user account",
            "1. Navigate to /login\n2. Enter registered credentials\n3. Click Login",
            "System authenticates user; JWT stored securely; user redirected to Active Projects dashboard",
            "Pass"
        ],
        [
            "Verify project-level RBAC enforcement (FR-1.3 / UC-02)",
            "Authenticated user (Project Owner)",
            "1. Open owned project workspace\n2. Inspect available controls",
            "Project Owner has full access to project settings, member management, and section deletion",
            "Pass"
        ],
        [
            "Verify user logout and session clearance (FR-1.4 / UC-03)",
            "Active logged-in session",
            "1. Click profile dropdown in top header\n2. Click 'Logout'",
            "JWT token purged from local storage; user redirected to login page; back navigation blocked",
            "Pass"
        ],
        [
            "Verify password reset link dispatch (FR-1.5, FR-1.6 / UC-04)",
            "Existing account email",
            "1. Navigate to /forgot-password\n2. Enter email address\n3. Click 'Send Reset Link'",
            "System delivers single-use, time-limited reset link to registered email via Supabase Auth",
            "Pass"
        ],
        [
            "Verify password update using reset token (FR-1.7 / UC-04)",
            "Valid unexpired reset token",
            "1. Open link from email\n2. Enter new password\n3. Submit form",
            "Password successfully updated in Supabase; token invalidated immediately; login succeeds with new password",
            "Pass"
        ],
        [
            "Verify profile display name and bio update (FR-1.8, FR-1.9 / UC-05)",
            "Logged-in user",
            "1. Open User Profile modal\n2. Edit Display Name and Description\n3. Save",
            "Profile record updated in database; updated name immediately reflected in navigation header",
            "Pass"
        ]
    ],
    [1.7, 1.1, 1.6, 1.5, 0.6]
)

# End of Section 4.1
doc.add_page_break()

# ------------------------------------------------------------------------------
# PAGE 6: 4.2 PROJECT MANAGEMENT MODULE
# ------------------------------------------------------------------------------
add_h(3, "4.2 Project Management Module", 107, "sec_4_2")
create_table(
    ["Test Scenario", "Pre-requisites", "Test Steps", "Expected Result", "Pass/Fail"],
    [
        [
            "Verify project creation with specification types (FR-2.1, FR-2.2 / UC-06)",
            "Authenticated user",
            "1. Navigate to Dashboard\n2. Click 'Create Project'\n3. Enter project title\n4. Select specification types (BusinessRS, SystemRS)\n5. Click Save",
            "New project created in database; user assigned as Project Leader; workspace enables only selected tabs",
            "Pass"
        ],
        [
            "Verify editing project details and specification types (FR-2.3 / UC-07)",
            "Authenticated user (Project Owner)",
            "1. Click Project Settings\n2. Edit Title and active specification types\n3. Click Save",
            "Project metadata updated in Supabase; workspace tabs dynamically reconfigure to match new types",
            "Pass"
        ],
        [
            "Verify assigned projects dashboard overview (FR-2.4 / UC-08)",
            "Active projects exist",
            "1. Navigate to Active Projects page\n2. Review project cards",
            "Dashboard displays all assigned projects showing project name, role (Leader/Member), and member count",
            "Pass"
        ],
        [
            "Verify assigning registered users as Project Members (FR-2.5 / UC-09)",
            "Authenticated user (Project Owner)",
            "1. Open Project Members modal\n2. Search user by email\n3. Click 'Assign Member'",
            "Member added to project_members table; assigned project appears on the member's dashboard",
            "Pass"
        ],
        [
            "Verify removing Project Members from project (FR-2.6 / UC-09)",
            "Authenticated user (Project Owner)",
            "1. Open Project Members modal\n2. Click 'Remove' on a member\n3. Confirm action",
            "Member record deleted; user immediately loses access to the project workspace",
            "Pass"
        ]
    ],
    [1.7, 1.1, 1.6, 1.5, 0.6]
)

# End of Section 4.2
doc.add_page_break()

# ------------------------------------------------------------------------------
# PAGE 7: 4.3 REQUIREMENT MANAGEMENT MODULE
# ------------------------------------------------------------------------------
add_h(3, "4.3 Requirement Management Module", 108, "sec_4_3")
create_table(
    ["Test Scenario", "Pre-requisites", "Test Steps", "Expected Result", "Pass/Fail"],
    [
        [
            "Verify custom section creation with auto-hierarchical ID (FR-3.1, FR-3.2 / UC-10)",
            "Project workspace open",
            "1. Select section 3.1\n2. Click '+ Add Subsection'\n3. Enter subsection title",
            "System appends subsection and automatically assigns hierarchical title ID (e.g. 3.1.2)",
            "Pass"
        ],
        [
            "Verify tabular requirement item creation & persistence (FR-3.3, FR-3.4 / UC-18)",
            "Document section open",
            "1. Click '+ Add Requirement'\n2. Fill Req ID, Description, Priority, V&V, Linkage\n3. Save",
            "Requirement row persisted as discrete database record with custom priority and linkage keys",
            "Pass"
        ],
        [
            "Verify rich-text contextual specification authoring (FR-3.5 / UC-11)",
            "Section editor open",
            "1. Enter specification text into TipTap editor\n2. Apply bold, bulleted list, and code formatting\n3. Pause 800ms",
            "Text formats cleanly; auto-save debounce triggers PUT request; save badge updates to 'Saved'",
            "Pass"
        ],
        [
            "Verify text highlighting to seed Glossary terms (FR-3.6 / UC-11)",
            "Text present in editor",
            "1. Highlight domain term (e.g. 'Actuator Torque')\n2. Click 'Elicit to Glossary' action",
            "Highlighted text pre-populates Term field in Glossary modal; user adds definition and saves",
            "Pass"
        ],
        [
            "Verify section deletion with warning prompt (FR-3.7 / UC-12)",
            "Authenticated user (Project Owner)",
            "1. Click 'Delete Section' button on parent section\n2. Review confirmation dialog",
            "System prompts warning dialog; on confirmation, section and child subsections are deleted",
            "Pass"
        ],
        [
            "Verify Terms, Acronyms, and References management (FR-3.8, FR-3.9, FR-3.10 / UC-13)",
            "Glossary view open",
            "1. Add Term & Definition\n2. Add Acronym\n3. Add Reference document link",
            "Entries saved to database; terms and acronyms expand in contextual tooltips throughout specification",
            "Pass"
        ],
        [
            "Verify contextual writing guidelines tooltip (FR-3.11 / UC-14)",
            "Section header visible",
            "1. Hover cursor over section information icon (i)",
            "Tooltip displays Humanoid-ReqSpec-Template writing guidelines and good/bad requirement examples",
            "Pass"
        ]
    ],
    [1.7, 1.1, 1.6, 1.5, 0.6]
)

# End of Section 4.3
doc.add_page_break()

# ------------------------------------------------------------------------------
# PAGE 8: 4.4 TRACEABILITY MODULE (RTM)
# ------------------------------------------------------------------------------
add_h(3, "4.4 Traceability Module (RTM)", 109, "sec_4_4")
create_table(
    ["Test Scenario", "Pre-requisites", "Test Steps", "Expected Result", "Pass/Fail"],
    [
        [
            "Verify Requirements Traceability Matrix display (FR-4.1 / UC-15)",
            "Requirements exist across levels",
            "1. Navigate to 'Traceability Matrix' tab\n2. Review cross-level table",
            "System generates interactive RTM grid mapping BusinessRS, StakeholderRS, SystemRS, and SoftwareRS",
            "Pass"
        ],
        [
            "Verify automatic RTM update on requirement edit (FR-4.2 / UC-15)",
            "RTM open",
            "1. In requirement card, modify linkage key\n2. Revisit RTM grid",
            "RTM automatically recalculates and reflects updated linkage relationships without manual refresh",
            "Pass"
        ]
    ],
    [1.7, 1.1, 1.6, 1.5, 0.6]
)

# End of Section 4.4
doc.add_page_break()

# ------------------------------------------------------------------------------
# PAGE 9: 4.5 DOCUMENT GENERATION MODULE
# ------------------------------------------------------------------------------
add_h(3, "4.5 Document Generation Module", 110, "sec_4_5")
create_table(
    ["Test Scenario", "Pre-requisites", "Test Steps", "Expected Result", "Pass/Fail"],
    [
        [
            "Verify structured SRS compilation layout (FR-5.1 / UC-16)",
            "Project data populated",
            "1. Navigate to 'Export Document' tab\n2. Preview compiled document",
            "System compiles all project data into layout conforming strictly to Humanoid-ReqSpec-Template",
            "Pass"
        ],
        [
            "Verify PDF document export (FR-5.2 / UC-16)",
            "Export tab open",
            "1. Click 'Download PDF'\n2. Open downloaded file in PDF viewer",
            "Browser downloads valid, high-resolution PDF document with cover page, TOC, and styled tables",
            "Pass"
        ],
        [
            "Verify DOCX document export (FR-5.3 / UC-16)",
            "Export tab open",
            "1. Click 'Download DOCX'\n2. Open downloaded file in Microsoft Word",
            "Browser downloads valid Microsoft Word .docx file with native headings, tables, and formatting",
            "Pass"
        ],
        [
            "Verify specification level export filtering (FR-5.4 / UC-16)",
            "Project has 4 levels",
            "1. In export modal, uncheck 'SoftwareRS'\n2. Download document",
            "Generated document includes only selected levels (BusinessRS, StakeholderRS, SystemRS)",
            "Pass"
        ]
    ],
    [1.7, 1.1, 1.6, 1.5, 0.6]
)

# End of Section 4.5
doc.add_page_break()

# ------------------------------------------------------------------------------
# PAGE 10: 4.6 FEEDBACK MODULE
# ------------------------------------------------------------------------------
add_h(3, "4.6 Feedback & Collaboration Module", 111, "sec_4_6")
create_table(
    ["Test Scenario", "Pre-requisites", "Test Steps", "Expected Result", "Pass/Fail"],
    [
        [
            "Verify free-text feedback submission (FR-6.1 / UC-17)",
            "Authenticated user",
            "1. Open Feedback tab\n2. Enter qualitative critique into comments box\n3. Click Submit",
            "Feedback message saved to database; confirmation alert displayed to user",
            "Pass"
        ],
        [
            "Verify numeric usability rating submission (FR-6.2 / UC-17)",
            "Feedback tab open",
            "1. Select rating star '5'\n2. Submit feedback",
            "Numeric score (1-5) validated and stored alongside feedback message",
            "Pass"
        ],
        [
            "Verify feedback persistence with timestamps (FR-6.3 / UC-17)",
            "Feedback submitted",
            "1. Query feedbacks table in Supabase",
            "Record contains created_at timestamp, user_id, rating, and feedback text for evaluation analysis",
            "Pass"
        ]
    ],
    [1.7, 1.1, 1.6, 1.5, 0.6]
)

# End of Section 4.6
doc.add_page_break()

# ------------------------------------------------------------------------------
# PAGE 11: 5.0 FUNCTIONAL TESTING: PROJECT MEMBER SCOPE (COLLABORATOR / REVIEWER)
# ------------------------------------------------------------------------------
add_h(1, "5. Functional Testing: Project Member Scope (Collaborator / Reviewer)", 112, "sec_5")
create_table(
    ["Test Scenario", "Pre-requisites", "Test Steps", "Expected Result", "Pass/Fail"],
    [
        [
            "Verify Member read/edit access to assigned specification",
            "Authenticated user (Assigned Project Member)",
            "1. Open assigned project\n2. Edit requirement description\n3. Attempt to delete section",
            "Member can edit requirements in active sections; section deletion and member management controls are hidden",
            "Pass"
        ],
        [
            "Verify Member RTM inspection",
            "Authenticated user (Assigned Project Member)",
            "1. Navigate to Traceability tab\n2. Inspect linkage grid",
            "Member can view matrix and filter by specification level to verify traceability",
            "Pass"
        ],
        [
            "Verify Member feedback and rating submission",
            "Authenticated user (Assigned Project Member)",
            "1. Open feedback tab\n2. Submit usability score and comments",
            "Member feedback successfully persisted for analysis by project leadership and researchers",
            "Pass"
        ]
    ],
    [1.7, 1.1, 1.6, 1.5, 0.6]
)

# End of Section 5
doc.add_page_break()

# ------------------------------------------------------------------------------
# PAGE 12: 6.0 NON FUNCTIONAL MODULE
# ------------------------------------------------------------------------------
add_h(1, "6. Non Functional Module", 113, "sec_6")
add_p("Rating Scale:\n1 - Does not meet requirement (Fail)\n2 - Below expectations\n3 - Meets expectations\n4 - Exceeds expectations\n5 - Excellent performance")

create_table(
    ["Aspect", "Rating"],
    [
        [
            "Portability: Verify that the web interface layout automatically adjusts to fit correctly on desktop monitors (1920x1080), laptop screens (1366x768), and tablet displays without cutting off buttons or editor controls.",
            "[/] 5 - Very Satisfied\n[ ] 4 - Satisfied\n[ ] 3 - Neutral\n[ ] 2 - Dissatisfied\n[ ] 1 - Very Dissatisfied"
        ],
        [
            "Usability: Evaluate how easy it is for a robotics engineer or collaborator to navigate the 8-tab workspace, author requirements, and view traceability without needing complex prior training.",
            "[/] 5 - Very Satisfied\n[ ] 4 - Satisfied\n[ ] 3 - Neutral\n[ ] 2 - Dissatisfied\n[ ] 1 - Very Dissatisfied"
        ],
        [
            "Performance: Verify that the website loads within 3 seconds after logging in and debounced auto-saving completes smoothly within 800ms without freezing the editor.",
            "[/] 5 - Very Satisfied\n[ ] 4 - Satisfied\n[ ] 3 - Neutral\n[ ] 2 - Dissatisfied\n[ ] 1 - Very Dissatisfied"
        ]
    ],
    [3.2, 3.3]
)

# End of Section 6
doc.add_page_break()

# ------------------------------------------------------------------------------
# PAGE 13 & 14: 7.0 SCENARIO TESTING
# ------------------------------------------------------------------------------
add_h(1, "7. Scenario Testing", 114, "sec_7")

add_h(3, "Flow 1: Creating a Project and Initializing Specification Types")
create_table(
    ["No.", "Test Item", "Actual Result (Pass/Fail)"],
    [
        ["1", "Authenticated user logs in and navigates to Dashboard", "PASS"],
        ["2", "User clicks 'Create Project' button and modal appears", "PASS"],
        ["3", "User enters project title 'Humanoid Bipedal Locomotion Spec'", "PASS"],
        ["4", "User selects specification types (BusinessRS, StakeholderRS, SystemRS, SoftwareRS)", "PASS"],
        ["5", "User clicks 'Create' to initialize the project database record (assigned as Project Leader)", "PASS"],
        ["6", "System redirects to the new project workspace with active tabs configured", "PASS"]
    ],
    [0.6, 4.6, 1.3]
)

add_h(3, "Flow 2: Hierarchical Section and Tabular Requirement Authoring")
create_table(
    ["No.", "Test Item", "Actual Result (Pass/Fail)"],
    [
        ["1", "User navigates to SystemRS tab in workspace", "PASS"],
        ["2", "User selects section 3.1 and clicks '+ Add Subsection'", "PASS"],
        ["3", "System automatically assigns hierarchical title ID '3.1.2'", "PASS"],
        ["4", "User types contextual specification in TipTap editor; auto-save badge updates", "PASS"],
        ["5", "User clicks '+ Add Requirement' in tabular card section", "PASS"],
        ["6", "User enters Req ID 'REQ-SYS-01', Description, Priority 'High', and V&V 'Test'", "PASS"],
        ["7", "User clicks Save; requirement persists with discrete database record", "PASS"]
    ],
    [0.6, 4.6, 1.3]
)

# Break before remaining flows for clean layout
doc.add_page_break()

add_h(3, "Flow 3: Establishing Cross-Level Traceability in RTM")
create_table(
    ["No.", "Test Item", "Actual Result (Pass/Fail)"],
    [
        ["1", "User navigates to Traceability Matrix tab", "PASS"],
        ["2", "User reviews matrix grid mapping BusinessRS to SystemRS", "PASS"],
        ["3", "User clicks intersection cell to link REQ-BUS-01 with REQ-SYS-01", "PASS"],
        ["4", "System creates bidirectional trace link; both requirement cards reflect mutual link", "PASS"],
        ["5", "User verifies orphan requirement counter decrements accordingly", "PASS"]
    ],
    [0.6, 4.6, 1.3]
)

add_h(3, "Flow 4: One-Click SRS Compilation and DOCX/PDF Export")
create_table(
    ["No.", "Test Item", "Actual Result (Pass/Fail)"],
    [
        ["1", "User navigates to Export tab", "PASS"],
        ["2", "User selects desired specification levels (All 4 levels)", "PASS"],
        ["3", "User clicks 'Export to Word (.docx)' button", "PASS"],
        ["4", "Backend compiles document and browser triggers native .docx download", "PASS"],
        ["5", "User opens downloaded .docx in Microsoft Word; verifies cover page, TOC, and tables", "PASS"],
        ["6", "User clicks 'Export to PDF' button and verifies identical layout in PDF viewer", "PASS"]
    ],
    [0.6, 4.6, 1.3]
)

# End of Section 7
doc.add_page_break()

# ------------------------------------------------------------------------------
# PAGE 15: 8.0 ACCEPTANCE SIGN OFF
# ------------------------------------------------------------------------------
add_h(1, "8. Acceptance Sign Off", 115, "sec_8")

p_sign_lead = doc.add_paragraph()
p_sign_lead.paragraph_format.space_before = Pt(12)
p_sign_lead.paragraph_format.space_after = Pt(24)
r_sl = p_sign_lead.add_run("I hereby confirm that the User Acceptance Testing (UAT) for the Humanoid Robotics Requirement Specification Platform (HumanoidReqSpecApp) has been conducted successfully. The system meets all specified functional requirements across the evaluated modules and conforms to the expected operational standards.")
r_sl.font.name = 'Times New Roman'
r_sl.font.size = Pt(12)
r_sl.font.color.rgb = COLOR_BLACK

create_table(
    ["Collaborator Sign-Off", "Candidate Acknowledgment"],
    [
        [
            "Authorized Signature:\n\n\n_____________________________________\n\nName: Prof. / Dr. [Collaborator Name]\nPosition: Senior Research Fellow / Systems Architect\nOrganization: EUREKA Robotics Centre (UK)\nDate: 2026-02-15",
            "Authorized Signature:\n\n\n_____________________________________\n\nName: Tan Zhen Yu\nMatric No: 22004845 / U2005342\nFaculty: FCSIT, Universiti Malaya\nDate: 2026-02-15"
        ]
    ],
    [3.2, 3.3]
)

out_uat_v2 = r'c:\Users\zheny\FYP\HumanoidReqSpecApp_UAT_V2.docx'
doc.save(out_uat_v2)
print(f"SUCCESS: HumanoidReqSpecApp_UAT_V2.docx saved at: {out_uat_v2}")
