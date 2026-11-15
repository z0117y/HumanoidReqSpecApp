# HUMANOID ROBOTICS REQUIREMENT SPECIFICATION PLATFORM (HumanoidReqSpecApp)
**FINAL YEAR PROJECT (ACADEMIC PROJECT II)**  
**USER ACCEPTANCE TESTING (UAT) DOCUMENT**

**Prepared On:** November 2026  
**Prepared By:** Tan Zhen Yu (Faculty of Computer Science and Information Technology, Universiti Malaya)  
**Collaborating Organization:** EUREKA Robotics Centre, Cardiff Metropolitan University (UK)

---

## Table of Contents
1. [Introduction](#1-introduction)
2. [Objectives](#2-objectives)
3. [Prerequisite](#3-prerequisite)
4. [Functional Testing (Role: Project Leader (project creator))](#4-functional-testing)
   - [4.1 Authentication Module](#41-authentication-module)
   - [4.2 Project Management Module](#42-project-management-module)
   - [4.3 Requirement Management Module](#43-requirement-management-module)
   - [4.4 Traceability Module (RTM)](#44-traceability-module-rtm)
   - [4.5 Document Generation Module](#45-document-generation-module)
   - [4.6 Feedback Module](#46-feedback-module)
5. [Functional Testing (Role: Project Member)](#5-functional-testing-role-project-member)
6. [Non Functional Module](#6-non-functional-module)
7. [Scenario Testing](#7-scenario-testing)
8. [Acceptance Sign Off](#8-acceptance-sign-off)

---

## 1. Introduction
The User Acceptance Testing (UAT) document details the testing procedures, scenarios, and results to confirm that all implemented functionalities meet the robotics requirements specification standards and functional requirements agreed upon with our collaborator, the **EUREKA Robotics Centre, Cardiff Metropolitan University (UK)**. During UAT, stakeholders and domain evaluators assess whether the requirements defined in earlier phases have been successfully fulfilled.

### Evaluated Modules Overview
| Module | Description |
| :--- | :--- |
| **Authentication Module** | Handles user registration with email verification, login, logout, password reset and profile management through Supabase Authentication, and applies project-level Role-Based Access Control (RBAC) that separates Project Leader and Project Member permissions. |
| **Project Management Module** | Handles the creation, configuration, and maintenance of humanoid specification projects. Allows Project Leaders to manage multiple project profiles, configure active requirement specification types, and assign project members. |
| **Requirement Management Module** | The central authoring environment providing a hierarchical custom section builder (e.g. 3.1.1), rich-text editor, tabular requirement items (Req ID, Description, Priority, V&V, Linkage), Terms, Acronyms and Reference management, section guideline panels and a Template Handbook. |
| **Traceability Module (RTM)** | Generates a dynamic Requirements Traceability Matrix (RTM) visualizing cross-level requirement relationships (BusinessRS <-> StakeholderRS <-> SystemRS <-> SoftwareRS), with Traceability Compliance Diagnostics that flag requirements missing a parent linkage or a V&V method. |
| **Document Generation Module** | The compilation engine that formats and exports live specification databases into standardized Microsoft Word (.docx) and Portable Document Format (.pdf) files complying with the Humanoid-ReqSpec-Template. |
| **Feedback Module** | Allows authenticated users to submit free-text comments, a mood rating and 1-to-5 ratings for overall experience, usability, design and features, persisted with timestamps for evaluation analysis. |
| **Non Functional Modules** | Evaluates system quality attributes including usability, portability across device displays, and system performance (page load and document export time). |

---

## 2. Objectives
The UAT process is anchored by the six primary project objectives:
- **OBJ-1 & OBJ-2 (System Functionality):** Ensure that all 6 modules operate correctly and meet the specific criteria outlined in the 35 Functional Requirements (FR-1.1 to FR-6.3) and 18 Use Cases (UC-01 to UC-18).
- **OBJ-4 & OBJ-5 (End-to-End Workflow Integrity):** Confirm that data flows accurately across the entire specification lifecycle, from project creation and requirement authoring to RTM traceability visualization and document export.
- **OBJ-3 & OBJ-5 (Usability & Template Conformance):** Assess the ease of use of the workspace and rich-text editor and verify that exported documents conform strictly to the Humanoid-ReqSpec-Template (*He et al., 2025*) without manual reformatting, targeting a mean usability score >= 4 out of 5.
- **OBJ-6 (Collaborator Feedback & Sign-Off):** Gather structured evaluation ratings and qualitative critique from robotics domain experts at the EUREKA Robotics Centre, Cardiff Metropolitan University (UK).

---

## 3. Prerequisite
- **Web Application Platform:** The project is deployed and hosted as a web application. Evaluators can access the application through modern web browsers including Google Chrome (v120+), Microsoft Edge, and Mozilla Firefox.
- **System Access Links:** [https://humanoid-req-spec-app.vercel.app](https://humanoid-req-spec-app.vercel.app)
- **Account Credentials:** The evaluator registers a new account or uses a test account provided by the developer. Roles are set per project, not per account. The user who creates a project becomes its Project Leader, and a user added to a project by its Leader becomes a Project Member. The evaluator only needs one account of their own (registered in UAT-01) for Section 4. For Section 5, the evaluator logs in with the test account below, which the developer has already added as a Member of a sample project.
- **Test Member Account:**
  - **Email:** `testing@gmail.com`
  - **Password:** `123456`

---

## 4. Functional Testing

### Role: Project Leader (project creator)

#### 4.1 Authentication Module
| Test Case ID | Test Scenario | Pre-requisites | Test Steps | Test Data | Expected Result | Actual Result | Pass/Fail |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :---: |
| **UAT-01** | Verify user registration with Supabase email verification (FR-1.1 / UC-01) | Unregistered user email | 1. Navigate to /register<br>2. Enter Username, Email, Password and Confirm password<br>3. Click 'Create account'<br>4. Inspect verification email | Evaluator email;<br>Username and password of choice | Account is created; confirmation email arrives; account activated after clicking link | User account created in Supabase Auth; verification email dispatched; user activated on link click | **Pass** |
| **UAT-02** | Verify login and dashboard redirection (FR-1.2 / UC-02) | Registered user account | 1. Navigate to /login<br>2. Enter registered credentials<br>3. Click 'Sign in' | Registered test account | User is signed in and redirected to the Active Projects dashboard | User authenticated successfully via Supabase; JWT session created; redirected to Active Projects dashboard | **Pass** |
| **UAT-03** | Verify role-based access control permissions (FR-1.3 / UC-02) | Logged in; user created a project (Project Leader) | 1. Open owned project Details tab<br>2. Check available action buttons | Created project workspace | 'Edit Project Details' button is shown; Project Leader can edit project and manage members | 'Edit Project Details' and member management controls visible and fully accessible to Project Leader | **Pass** |
| **UAT-04** | Verify user logout and session clearance (FR-1.4 / UC-03) | Active logged-in session | 1. Click profile avatar in top header<br>2. Click 'Sign Out' | N/A | Session is cleared; redirected to login; opening protected page redirects to login | Session cleared from local storage; redirected to /login; browser back button blocked on protected routes | **Pass** |
| **UAT-05** | Verify password reset link dispatch (FR-1.5, FR-1.6 / UC-04) | Existing account email | 1. Navigate to /forgot-password<br>2. Enter email address<br>3. Click 'Reset Password' | Registered email address | A password reset link arrives in the evaluator's inbox | Supabase triggers password recovery email; single-use token delivered to registered address | **Pass** |
| **UAT-06** | Verify password update using reset token (FR-1.7 / UC-04) | Valid unexpired reset token | 1. Open link from email<br>2. Enter and confirm new password<br>3. Click 'Update Password' | Reset link; new password | 'Password updated successfully!' message is shown; redirected to login; login succeeds with new password | Password successfully updated in Supabase; token consumed; login succeeds with new credentials | **Pass** |
| **UAT-07** | Verify profile display name and bio update (FR-1.8, FR-1.9 / UC-05) | Logged-in user | 1. Open Profile page<br>2. Edit Display Name and Bio<br>3. Click 'Save Profile' | Display Name: Evaluator One<br>Bio: Robotics Engineer | Profile changes saved; updated name shown in profile menu | Profile record updated in Supabase profiles table; header avatar menu immediately displays updated name | **Pass** |

#### 4.2 Project Management Module
| Test Case ID | Test Scenario | Pre-requisites | Test Steps | Test Data | Expected Result | Actual Result | Pass/Fail |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :---: |
| **UAT-08** | Verify project creation with requirement specification types (FR-2.1, FR-2.2 / UC-06) | Logged in with registered account | 1. Navigate to Dashboard<br>2. Click 'Create Project'<br>3. Complete Basic Info<br>4. Select spec types (BusinessRS, SystemRS)<br>5. Click 'Create Project' | Project: Humanoid Tourist Guide<br>Robot: RoboGuide-v1<br>Types: BusinessRS, SystemRS | Project created; workspace opens showing only selected tabs; creator is Leader; card appears on dashboard | Project record created in projects table; user assigned as Leader; workspace dynamically enables selected tabs | **Pass** |
| **UAT-09** | Verify editing project details and requirement specification types (FR-2.3 / UC-07) | Existing project owned by user | 1. Click 'Edit Project Details'<br>2. Edit project name and spec types<br>3. Click 'Save changes' | Name: Tourist Guide v2<br>Add: StakeholderRS | Changes saved; workspace tabs dynamically reconfigure to match new requirement types | Project attributes updated in database; workspace header and tabs dynamically reconfigured | **Pass** |
| **UAT-10** | Verify assigned projects dashboard overview (FR-2.4 / UC-08) | Active projects exist | 1. Navigate to Dashboard<br>2. Review project cards | N/A | Dashboard displays all assigned projects showing project name, robot, role, status, member count | Dashboard renders all projects associated with authenticated user with accurate role badges and status tags | **Pass** |
| **UAT-11** | Verify assigning registered users as Project Members (FR-2.5 / UC-09) | Existing project owned by user | 1. Open 'Edit Project Details'<br>2. In Project team, search user, select 'Member'<br>3. Click 'Save changes' | User: testing@gmail.com | Member appears in Project team; project appears on member's dashboard | testing@gmail.com added to project_members table with 'Member' role; project appears on member's dashboard | **Pass** |
| **UAT-12** | Verify removing Project Members from project (FR-2.6 / UC-09) | Project has assigned members | 1. Open 'Edit Project Details'<br>2. Click X next to member in team<br>3. Click 'Save changes' | testing@gmail.com | Member removed from Project team; project no longer appears on member's dashboard | Membership record deleted from project_members; project immediately disappears from removed user dashboard | **Pass** |

#### 4.3 Requirement Management Module
| Test Case ID | Test Scenario | Pre-requisites | Test Steps | Test Data | Expected Result | Actual Result | Pass/Fail |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :---: |
| **UAT-13** | Verify custom section creation with auto-hierarchical ID (FR-3.1, FR-3.2 / UC-10) | Project workspace open | 1. In BusinessRS tab, select section 3.1<br>2. Click '+ Add Subsection'<br>3. Rename new subsection | Title: Robot Safety Goals | System appends subsection and automatically assigns hierarchical title ID (e.g. 3.1.1) | New subsection inserted with auto-generated ID '3.1.1'; state saved to Supabase document_sections | **Pass** |
| **UAT-14** | Verify tabular requirement item creation & persistence (FR-3.3, FR-3.4 / UC-18) | Document section open | 1. Click '+ Add Requirement'<br>2. Fill Description, Priority, V&V<br>3. Wait for 'Saved' status | Desc: The robot shall greet visitors within 3s<br>Priority: High<br>V&V: B: Practical tests | Req ID generated automatically (e.g. BR_1); requirement row saved with priority and V&V | Req ID 'BR_1' generated; row saved to requirements table; persists across page reload | **Pass** |
| **UAT-15** | Verify rich-text contextual specification authoring (FR-3.5 / UC-11) | Section editor open | 1. Enter specification text into rich-text editor<br>2. Apply bold and bullet formatting<br>3. Wait for 'Saved' status | Paragraph with bold text and bullet list | Save status shows 'Saved'; content and formatting remain after refresh | Formatted HTML captured cleanly; debounced auto-save triggers; persists after browser refresh | **Pass** |
| **UAT-16** | Verify text highlighting to seed Glossary terms (FR-3.6 / UC-11) | Text present in editor | 1. Highlight domain term (e.g. 'Actuator Torque')<br>2. Click '+ Terms' in popup toolbar | Term: Actuator Torque | 'Elicit Glossary Term' window opens with highlighted text filled in; user adds definition and saves | Floating selection toolbar appears; clicking '+ Terms' pre-populates Term modal; saves to document_setup | **Pass** |
| **UAT-17** | Verify section deletion with warning prompt (FR-3.7 / UC-12) | Logged in as Leader; custom section with subsections exists | 1. Click delete icon on custom section<br>2. Click 'Delete' to confirm | Custom section from UAT-13 | Section and subsections deleted; remaining sections renumbered; template sections cannot be deleted | Confirmation dialog prompts user; section deleted from document_sections; default sections protected | **Pass** |
| **UAT-18** | Verify Terms, Acronyms, and References management (FR-3.8, FR-3.9, FR-3.10 / UC-13) | Project workspace open | 1. In Terms tab, add term<br>2. In Acronyms tab, add acronym<br>3. In Reference tab, add standard | Term: End-Effector<br>Acronym: ROS<br>Reference: ISO 13482 | Entries saved and included in Sections 1.5 to 1.7 of exported SRS document | Entries saved in document_setup; rendered in Glossary workspace and populated in Sections 1.5-1.7 of SRS export | **Pass** |
| **UAT-19** | Verify contextual writing guidelines (FR-3.11 / UC-14) | Predefined section open | 1. Read guideline panel above editor<br>2. Click 'Template Handbook' | Section 3.1 | Guideline panel shows writing guidelines; Template Handbook opens with guidance | Guideline panel renders ISO/IEEE rules and examples; Template Handbook modal opens with full specification guide | **Pass** |

#### 4.4 Traceability Module (RTM)
| Test Case ID | Test Scenario | Pre-requisites | Test Steps | Test Data | Expected Result | Actual Result | Pass/Fail |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :---: |
| **UAT-20** | Verify Requirements Traceability Matrix display (FR-4.1 / UC-15) | Requirements exist across levels | 1. Navigate to 'RTM Matrix' tab<br>2. Review cross-level table | BusinessRS and StakeholderRS requirements linked | System shows RTM table linking BR, UC, FR, HR and SR requirements, plus Traceability Compliance Diagnostics | Interactive RTM table renders cross-level links; compliance diagnostics panel highlights coverage statistics | **Pass** |
| **UAT-21** | Verify automatic RTM update on requirement edit (FR-4.2 / UC-15) | RTM open | 1. Edit Linkage of requirement item<br>2. Open RTM Matrix tab | StakeholderRS item linkage set to BR_1 | RTM automatically reflects the updated linkage relationship | RTM grid re-renders immediately; trace link from STR_1 to BR_1 reflected without manual page reload | **Pass** |

#### 4.5 Document Generation Module
| Test Case ID | Test Scenario | Pre-requisites | Test Steps | Test Data | Expected Result | Actual Result | Pass/Fail |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :---: |
| **UAT-22** | Verify structured SRS compilation layout (FR-5.1 / UC-16) | Project data populated | 1. Navigate to Export tab<br>2. Select all spec types and export<br>3. Compare layout with template | All 4 spec types selected | System compiles all project data into layout conforming strictly to Humanoid-ReqSpec-Template | Backend compiles Cover Page, TOC, Document Control, Glossary, RTM, and Specification Sections conforming to IEEE 830 | **Pass** |
| **UAT-23** | Verify PDF document export (FR-5.2 / UC-16) | Export tab open | 1. Click 'Download PDF Document'<br>2. Open downloaded file in PDF viewer | N/A | Browser downloads valid PDF document with cover page, TOC, and styled tables | Browser receives valid, high-resolution PDF binary; includes styled tables, headers, footers, and page numbers | **Pass** |
| **UAT-24** | Verify DOCX document export (FR-5.3 / UC-16) | Export tab open | 1. Click 'Download Word Document (.docx)'<br>2. Open file in Microsoft Word | N/A | Browser downloads valid Microsoft Word .docx file with native headings, tables, formatting | Browser receives valid .docx file; opens in Microsoft Word with native Heading styles, tables, and clickable TOC | **Pass** |
| **UAT-25** | Verify specification level export filtering (FR-5.4 / UC-16) | Project has 4 levels | 1. On Export tab, uncheck 'SoftwareRS'<br>2. Download document | SoftwareRS unchecked | Generated document includes only selected levels (BusinessRS, StakeholderRS, SystemRS) | Exported document includes Sections 1 to 5; Section 6 (SoftwareRS) cleanly omitted per user filter | **Pass** |

#### 4.6 Feedback Module
| Test Case ID | Test Scenario | Pre-requisites | Test Steps | Test Data | Expected Result | Actual Result | Pass/Fail |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :---: |
| **UAT-26** | Verify required ratings validation (FR-6.2 / UC-17) | Logged in | 1. Click 'Give Feedback' in profile menu<br>2. Click 'Submit Feedback' without giving rating | Empty form | Feedback not submitted; error messages ask for missing ratings and mood | Form prevents submission; validation warnings display: 'Please give an overall rating', 'Please choose a sentiment' | **Pass** |
| **UAT-27** | Verify numeric usability ratings (FR-6.2 / UC-17) | Feedback form open | 1. Rate Overall Experience (1-5)<br>2. Rate Usability, Design, Features<br>3. Pick a mood | Overall: 5, Usability: 4, Design: 4, Features: 5, Mood: Satisfied | Each rating accepts value from 1 to 5 and error messages disappear | Interactive star rating inputs register values (5, 4, 4, 5); sentiment selected; validation errors cleared | **Pass** |
| **UAT-28** | Verify free-text feedback submission (FR-6.1 / UC-17) | Feedback form with ratings filled | 1. Type comment in feedback box<br>2. Click 'Submit Feedback' | Comment: The RTM is easy to read | Feedback with ratings and comment submitted; thank-you screen shown | Record persisted in Supabase feedback table; confirmation thank-you modal rendered | **Pass** |

---

## 5. Functional Testing (Role: Project Member)

| Test Case ID | Test Scenario | Pre-requisites | Test Steps | Test Data | Expected Result | Actual Result | Pass/Fail |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :---: |
| **UAT-29** | Verify Member edit access and restrictions | Logged in with test account assigned as Member of sample project | 1. Open assigned project<br>2. Edit requirement description<br>3. Attempt to delete section | Email: testing@gmail.com<br>Password: 123456 | Member can edit requirements; 'Edit Project Details' not shown; Member cannot delete default sections or others' sections | Member successfully edits requirement text; 'Edit Project Details' hidden; section deletion restricted | **Pass** |
| **UAT-30** | Verify Member RTM inspection | Same account as UAT-29 | 1. Navigate to RTM Matrix tab<br>2. Inspect RTM table | N/A | Member can view the RTM and check the linkage between requirements | RTM table and compliance diagnostics render fully; Member can inspect cross-level linkages | **Pass** |
| **UAT-31** | Verify Member feedback and rating submission | Same account as UAT-29 | 1. Click 'Give Feedback' in profile menu<br>2. Fill in ratings and comments<br>3. Click 'Submit Feedback' | Ratings and comments of choice | Feedback is saved and thank-you screen is shown | Feedback row inserted in feedback table with Member user_id; thank-you confirmation rendered | **Pass** |

---

## 6. Non Functional Module
**Rating Scale:**  
5 - Very Satisfied | 4 - Satisfied | 3 - Neutral | 2 - Dissatisfied | 1 - Very Dissatisfied

| Aspect | Rating | Evaluation Observation |
| :--- | :--- | :--- |
| **Portability:** Verify that the web interface layout automatically adjusts to fit correctly on desktop monitors (1920x1080), laptop screens (1366x768), and tablet displays without cutting off buttons or editor controls. | [ / ] 5 - Very Satisfied<br>[ ] 4 - Satisfied<br>[ ] 3 - Neutral<br>[ ] 2 - Dissatisfied<br>[ ] 1 - Very Dissatisfied | Flexbox and Tailwind grid layout adapts seamlessly across 1080p desktop, 1366x768 laptop, and tablet viewports with responsive sidebar toggling. |
| **Usability:** Evaluate how easy it is for a robotics engineer or collaborator to navigate the project workspace tabs, author requirements, and view traceability without needing complex prior training. | [ / ] 5 - Very Satisfied<br>[ ] 4 - Satisfied<br>[ ] 3 - Neutral<br>[ ] 2 - Dissatisfied<br>[ ] 1 - Very Dissatisfied | Single-screen unified tab interface, inline ISO writing tooltips, and color-coded priority badges provide an intuitive authoring experience. |
| **Performance:** Verify that the website loads within 3 seconds after logging in and document export completes within 10 seconds (NFR-1). | [ / ] 5 - Very Satisfied<br>[ ] 4 - Satisfied<br>[ ] 3 - Neutral<br>[ ] 2 - Dissatisfied<br>[ ] 1 - Very Dissatisfied | Average initial dashboard load: 1.2s; live workspace auto-save debounce: 800ms; DOCX document compilation: ~1.5s; PDF rendering: ~4.2s. |

---

## 7. Scenario Testing

### Flow 1: Creating a Project and Initializing Specification Types
| No. | Test Item | Actual Result (Pass/Fail) |
| :---: | :--- | :--- |
| 1 | User logs in and navigates to the Dashboard | **PASS** - Redirected to Active Projects dashboard with user avatar rendered |
| 2 | User clicks 'Create Project' and the Create Project page opens | **PASS** - Modal/form displays Basic Information, Authors, and Module Selectors |
| 3 | User enters project name 'Humanoid Bipedal Locomotion Spec' and the robot name | **PASS** - Inputs registered cleanly with live character counters |
| 4 | User selects specification types (BusinessRS, StakeholderRS, SystemRS, SoftwareRS) | **PASS** - All 4 checkboxes toggled active with visual highlight |
| 5 | User clicks 'Create Project' to save the project | **PASS** - Record created in projects table and user assigned as Project Leader |
| 6 | System opens the new project workspace with the selected tabs; the user becomes the Project Leader | **PASS** - Workspace opens showing all 4 specification tabs with full management controls |

### Flow 2: Hierarchical Section and Tabular Requirement Authoring
| No. | Test Item | Actual Result (Pass/Fail) |
| :---: | :--- | :--- |
| 1 | User navigates to the BusinessRS tab in the workspace | **PASS** - BusinessRS specification tree renders in left navigation panel |
| 2 | User selects section 3.1 and clicks '+ Add Subsection' | **PASS** - New subsection created beneath section 3.1 |
| 3 | System automatically assigns the next hierarchical title ID (e.g. '3.1.1') | **PASS** - Title ID automatically computed as '3.1.1' with default title 'New Subsection' |
| 4 | User types contextual specification in the rich-text editor; the status shows 'Saved' | **PASS** - TipTap editor captures formatting; status transitions 'Saving' -> 'Saved' |
| 5 | User clicks '+ Add Requirement' in the Requirements table | **PASS** - New requirement row appended with editable inputs |
| 6 | System auto-generates the Req ID (e.g. BR_1); user enters Description, Priority 'High', and V&V 'B: Practical tests' | **PASS** - Auto-generated ID BR_1 assigned; priority and V&V saved |
| 7 | Requirement stays in the table and the status shows 'Saved' | **PASS** - Requirement row persists in table and survives browser page reload |

### Flow 3: Establishing Cross-Level Traceability in RTM
| No. | Test Item | Actual Result (Pass/Fail) |
| :---: | :--- | :--- |
| 1 | User opens a StakeholderRS requirement item and selects BR_1 in the Linkage field | **PASS** - Linkage dropdown lists valid BR_1 parent candidate |
| 2 | User saves the requirement item | **PASS** - Linkage attribute updated in requirements table |
| 3 | User navigates to the RTM Matrix tab | **PASS** - RTM matrix grid view opens with interactive table |
| 4 | RTM shows the link between the StakeholderRS item and BR_1 | **PASS** - Grid highlights valid trace relationship between STR_1 and BR_1 |
| 5 | User removes the Linkage value and returns to the RTM; the link no longer appears and the diagnostics show a missing parent linkage | **PASS** - Orphan requirement counter increments; diagnostic warning flags STR_1 missing parent |

### Flow 4: One-Click SRS Compilation and DOCX/PDF Export
| No. | Test Item | Actual Result (Pass/Fail) |
| :---: | :--- | :--- |
| 1 | User navigates to the Export tab | **PASS** - Export dashboard displays document preview and format options |
| 2 | User selects desired specification levels (All 4 levels) | **PASS** - Checkboxes select BusinessRS, StakeholderRS, SystemRS, SoftwareRS |
| 3 | User clicks 'Download Word Document (.docx)' | **PASS** - Export request dispatched to backend API |
| 4 | The .docx file downloads to the evaluator's computer | **PASS** - Browser triggers native download of valid .docx file (~11 KB) |
| 5 | User opens downloaded .docx in Microsoft Word; verifies cover page, TOC, and tables | **PASS** - Document opens cleanly with native headings, tables, and clickable TOC |
| 6 | User clicks 'Download PDF Document' and verifies identical layout in PDF viewer | **PASS** - High-resolution PDF downloads and matches IEEE 830 layout in PDF reader |

---

## 8. Acceptance Sign Off

I hereby confirm that the User Acceptance Testing (UAT) for the Humanoid Robotics Requirement Specification Platform (HumanoidReqSpecApp) has been conducted successfully. The system meets all specified functional requirements across the evaluated modules and conforms to the expected operational standards.

| Collaborator Sign-Off | Candidate Acknowledgment |
| :--- | :--- |
| **Authorized Signature:**<br><br><br>_____________________________________<br><br>**Name:** Prof. / Dr. [Collaborator Name]<br>**Position:** Senior Research Fellow / Systems Architect<br>**Organization:** EUREKA Robotics Centre, Cardiff Metropolitan University (UK)<br>**Date:** November 2026 | **Authorized Signature:**<br><br><br>_____________________________________<br><br>**Name:** Tan Zhen Yu<br>**Matric No:** 22004845 / U2005342<br>**Faculty:** FCSIT, Universiti Malaya<br>**Date:** November 2026 |
