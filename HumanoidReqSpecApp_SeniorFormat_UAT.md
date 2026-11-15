# Humanoid Robotics Requirement Specification Platform (HumanoidReqSpecApp)
**Final Year Project (Academic Project II)**  
**User Acceptance Testing Document (UAT)**

**Prepared On:** February 2026  
**Prepared By:** Tan Zhen Yu (Faculty of Computer Science and Information Technology, Universiti Malaya)  
**Collaborating Organization:** EUREKA Robotics Centre (UK)

---

## Table of Contents
1. [Introduction](#1-introduction)
2. [Objectives](#2-objectives)
3. [Prerequisite](#3-prerequisite)
4. [Functional Testing: Project Leader Scope (Project Creator / Owner)](#4-functional-testing-project-leader-scope-project-creator--owner)
   - [4.1 Authentication Module](#41-authentication-module)
   - [4.2 Project Management Module](#42-project-management-module)
   - [4.3 Requirement Management Module](#43-requirement-management-module)
   - [4.4 Traceability Module (RTM)](#44-traceability-module-rtm)
   - [4.5 Document Generation Module](#45-document-generation-module)
   - [4.6 Feedback & Collaboration Module](#46-feedback--collaboration-module)
5. [Functional Testing: Project Member Scope (Collaborator / Reviewer)](#5-functional-testing-project-member-scope-collaborator--reviewer)
6. [Non Functional Module](#6-non-functional-module)
7. [Scenario Testing](#7-scenario-testing)
8. [Acceptance Sign Off](#8-acceptance-sign-off)

---

## 1. Introduction
The User Acceptance Testing (UAT) document details the testing procedures, scenarios, and results to confirm that all implemented functionalities meet the robotics requirements specification standards and functional requirements agreed upon with our collaborator, the **EUREKA Robotics Centre (UK)**. During UAT, stakeholders and domain evaluators assess whether the requirements defined in earlier phases have been successfully fulfilled.

### Module Overview
| Module | Description |
| :--- | :--- |
| **Authentication Module** | Controls system security through User Management, credential login via Supabase Authentication, password resets, and Role-Based Access Control (RBAC) distinguishing Project Leaders and Project Members at the project level. |
| **Project Management Module** | Handles the creation, configuration, and maintenance of humanoid specification projects. Any authenticated user can create a project (becoming its Project Leader), configure active specification types, and assign project members. |
| **Requirement Management Module** | The central authoring environment providing a hierarchical custom section builder (e.g. 3.1.2), TipTap rich-text editor, tabular requirement items (Req ID, Description, Priority, V&V, Linkage), Glossary/Reference management, and contextual guideline tooltips. |
| **Traceability Module (RTM)** | Generates a dynamic Requirements Traceability Matrix (RTM) visualizing cross-level requirement relationships (BusinessRS <-> StakeholderRS <-> SystemRS <-> SoftwareRS) and automatically detecting orphan requirements. |
| **Document Generation Module** | The compilation engine that formats and exports live specification databases into standardized Microsoft Word (.docx) and Portable Document Format (.pdf) files complying with the Humanoid-ReqSpec-Template. |
| **Feedback & Collaboration Module** | An integrated communication channel allowing evaluators and collaborators to submit free-text critiques and 1-to-5 numeric usability ratings, persisted with timestamps for evaluation analysis. |
| **Non Functional Modules** | Evaluates system quality attributes including usability, portability across device displays, and system performance/auto-saving responsiveness. |

---

## 2. Objectives
The primary objective of this User Acceptance Testing (UAT) is to evaluate and validate the fulfillment of the six project objectives defined in Chapter 1.3 of the final thesis report and presented during Viva 1:
- **OBJ-1 (Structured SRS Creation):** Build a web platform that supports structured SRS creation across BusinessRS, StakeholderRS, SystemRS and SoftwareRS, aligned with the Humanoid-ReqSpec-Template (*He et al., 2025*).
- **OBJ-2 (Role-Based Access Control):** Implement role-based access control (RBAC) that separates Project Leader and Project Member capabilities for collaborative authorship within a defined project scope.
- **OBJ-3 (User-Friendly Interface):** Design a user-friendly interface usable without prior training, targeting a mean usability rating of at least 4 out of 5 through the integrated feedback module.
- **OBJ-4 (Requirement Traceability):** Provide requirement traceability through an auto-generated Requirements Traceability Matrix (RTM) that visualises cross-level requirement relationships.
- **OBJ-5 (SRS Document Export):** Generate SRS exports in PDF and DOCX that conform directly to the Humanoid-ReqSpec-Template layout, with no manual reformatting.
- **OBJ-6 (Collaborator Evaluation):** Evaluate usability and functional adequacy through iterative prototype evaluation and user feedback collection with external collaborators.

---

## 3. Prerequisite
- **Web Application Platform:** The project is deployed and hosted as a web application. Evaluators can access the application through modern web browsers including Google Chrome (v120+), Microsoft Edge, and Mozilla Firefox.
- **Production Deployment URL:** `https://humanoid-req-spec-app.vercel.app`
- **Local Development Staging URL:** `http://localhost:5173`
- **Account Roles & Access Model:** In HumanoidReqSpecApp, roles are scoped at the **project level** rather than the global account level. Any registered user can sign in. When any authenticated user creates a project, they automatically hold **Project Leader (Owner)** permissions for that project. When invited by another owner, they hold **Project Member** permissions.

---

## 4. Functional Testing: Project Leader Scope (Project Creator / Owner)

> *Note on Role-Based Access Control (RBAC): In HumanoidReqSpecApp, roles are scoped at the project level rather than the global account level. Any authenticated user can create a new specification project and automatically assumes the Project Leader (Owner) role for that project, granting full management authority. When assigned to projects created by other users, the user operates under Project Member permissions.*

### 4.1 Authentication Module
| Test Scenario | Pre-requisites | Test Steps | Expected Result | Pass/Fail |
| :--- | :--- | :--- | :--- | :---: |
| Verify user registration with Supabase email verification (FR-1.1 / UC-01) | Unregistered user email | 1. Navigate to /register<br>2. Enter Username, Email, and Password<br>3. Click Register<br>4. Inspect verification email | User account created; Supabase confirmation email delivered; account activated upon clicking link | **Pass** |
| Verify login and dashboard redirection (FR-1.2 / UC-02) | Registered user account | 1. Navigate to /login<br>2. Enter registered credentials<br>3. Click Login | System authenticates user; JWT stored securely; user redirected to Active Projects dashboard | **Pass** |
| Verify project-level RBAC enforcement (FR-1.3 / UC-02) | Authenticated user (Project Owner) | 1. Open owned project workspace<br>2. Inspect available controls | Project Owner has full access to project settings, member management, and section deletion | **Pass** |
| Verify user logout and session clearance (FR-1.4 / UC-03) | Active logged-in session | 1. Click profile dropdown in top header<br>2. Click 'Logout' | JWT token purged from local storage; user redirected to login page; back navigation blocked | **Pass** |
| Verify password reset link dispatch (FR-1.5, FR-1.6 / UC-04) | Existing account email | 1. Navigate to /forgot-password<br>2. Enter email address<br>3. Click 'Send Reset Link' | System delivers single-use, time-limited reset link to registered email via Supabase Auth | **Pass** |
| Verify password update using reset token (FR-1.7 / UC-04) | Valid unexpired reset token | 1. Open link from email<br>2. Enter new password<br>3. Submit form | Password successfully updated in Supabase; token invalidated immediately; login succeeds with new password | **Pass** |
| Verify profile display name and bio update (FR-1.8, FR-1.9 / UC-05) | Logged-in user | 1. Open User Profile modal<br>2. Edit Display Name and Description<br>3. Save | Profile record updated in database; updated name immediately reflected in navigation header | **Pass** |

### 4.2 Project Management Module
| Test Scenario | Pre-requisites | Test Steps | Expected Result | Pass/Fail |
| :--- | :--- | :--- | :--- | :---: |
| Verify project creation with specification types (FR-2.1, FR-2.2 / UC-06) | Authenticated user | 1. Navigate to Dashboard<br>2. Click 'Create Project'<br>3. Enter project title<br>4. Select specification types (BusinessRS, SystemRS)<br>5. Click Save | New project created in database; user assigned as Project Leader; workspace enables only selected tabs | **Pass** |
| Verify editing project details and specification types (FR-2.3 / UC-07) | Authenticated user (Project Owner) | 1. Click Project Settings<br>2. Edit Title and active specification types<br>3. Click Save | Project metadata updated in Supabase; workspace tabs dynamically reconfigure to match new types | **Pass** |
| Verify assigned projects dashboard overview (FR-2.4 / UC-08) | Active projects exist | 1. Navigate to Active Projects page<br>2. Review project cards | Dashboard displays all assigned projects showing project name, role (Leader/Member), and member count | **Pass** |
| Verify assigning registered users as Project Members (FR-2.5 / UC-09) | Authenticated user (Project Owner) | 1. Open Project Members modal<br>2. Search user by email<br>3. Click 'Assign Member' | Member added to project_members table; assigned project appears on the member's dashboard | **Pass** |
| Verify removing Project Members from project (FR-2.6 / UC-09) | Authenticated user (Project Owner) | 1. Open Project Members modal<br>2. Click 'Remove' on a member<br>3. Confirm action | Member record deleted; user immediately loses access to the project workspace | **Pass** |

### 4.3 Requirement Management Module
| Test Scenario | Pre-requisites | Test Steps | Expected Result | Pass/Fail |
| :--- | :--- | :--- | :--- | :---: |
| Verify custom section creation with auto-hierarchical ID (FR-3.1, FR-3.2 / UC-10) | Authenticated user (Project Owner/Member) | 1. Select section 3.1<br>2. Click '+ Add Subsection'<br>3. Enter subsection title | System appends subsection and automatically assigns hierarchical title ID (e.g. 3.1.2) | **Pass** |
| Verify tabular requirement item creation & persistence (FR-3.3, FR-3.4 / UC-18) | Document section open | 1. Click '+ Add Requirement'<br>2. Fill Req ID, Description, Priority, V&V, Linkage<br>3. Save | Requirement row persisted as discrete database record with custom priority and linkage keys | **Pass** |
| Verify rich-text contextual specification authoring (FR-3.5 / UC-11) | Section editor open | 1. Enter specification text into TipTap editor<br>2. Apply bold, bulleted list, and code formatting<br>3. Pause 800ms | Text formats cleanly; auto-save debounce triggers PUT request; save badge updates to 'Saved' | **Pass** |
| Verify text highlighting to seed Glossary terms (FR-3.6 / UC-11) | Text present in editor | 1. Highlight domain term (e.g. 'Actuator Torque')<br>2. Click 'Elicit to Glossary' action | Highlighted text pre-populates Term field in Glossary modal; user adds definition and saves | **Pass** |
| Verify section deletion with warning prompt (FR-3.7 / UC-12) | Authenticated user (Project Owner) | 1. Click 'Delete Section' button on parent section<br>2. Review confirmation dialog | System prompts warning dialog; on confirmation, section and child subsections are deleted | **Pass** |
| Verify Terms, Acronyms, and References management (FR-3.8, FR-3.9, FR-3.10 / UC-13) | Glossary view open | 1. Add Term & Definition<br>2. Add Acronym<br>3. Add Reference document link | Entries saved to database; terms and acronyms expand in contextual tooltips throughout specification | **Pass** |
| Verify contextual writing guidelines tooltip (FR-3.11 / UC-14) | Section header visible | 1. Hover cursor over section information icon (i) | Tooltip displays Humanoid-ReqSpec-Template writing guidelines and good/bad requirement examples | **Pass** |

### 4.4 Traceability Module (RTM)
| Test Scenario | Pre-requisites | Test Steps | Expected Result | Pass/Fail |
| :--- | :--- | :--- | :--- | :---: |
| Verify Requirements Traceability Matrix display (FR-4.1 / UC-15) | Requirements exist across levels | 1. Navigate to 'Traceability Matrix' tab<br>2. Review cross-level table | System generates interactive RTM grid mapping BusinessRS, StakeholderRS, SystemRS, and SoftwareRS | **Pass** |
| Verify automatic RTM update on requirement edit (FR-4.2 / UC-15) | RTM open | 1. In requirement card, modify linkage key<br>2. Revisit RTM grid | RTM automatically recalculates and reflects updated linkage relationships without manual refresh | **Pass** |

### 4.5 Document Generation Module
| Test Scenario | Pre-requisites | Test Steps | Expected Result | Pass/Fail |
| :--- | :--- | :--- | :--- | :---: |
| Verify structured SRS compilation layout (FR-5.1 / UC-16) | Project data populated | 1. Navigate to 'Export Document' tab<br>2. Preview compiled document | System compiles all project data into layout conforming strictly to Humanoid-ReqSpec-Template | **Pass** |
| Verify PDF document export (FR-5.2 / UC-16) | Export tab open | 1. Click 'Download PDF'<br>2. Open downloaded file in PDF viewer | Browser downloads valid, high-resolution PDF document with cover page, TOC, and styled tables | **Pass** |
| Verify DOCX document export (FR-5.3 / UC-16) | Export tab open | 1. Click 'Download DOCX'<br>2. Open downloaded file in Microsoft Word | Browser downloads valid Microsoft Word .docx file with native headings, tables, and formatting | **Pass** |
| Verify specification level export filtering (FR-5.4 / UC-16) | Project has 4 levels | 1. In export modal, uncheck 'SoftwareRS'<br>2. Download document | Generated document includes only selected levels (BusinessRS, StakeholderRS, SystemRS) | **Pass** |

### 4.6 Feedback & Collaboration Module
| Test Scenario | Pre-requisites | Test Steps | Expected Result | Pass/Fail |
| :--- | :--- | :--- | :--- | :---: |
| Verify free-text feedback submission (FR-6.1 / UC-17) | Authenticated user | 1. Open Feedback tab<br>2. Enter qualitative critique into comments box<br>3. Click Submit | Feedback message saved to database; confirmation alert displayed to user | **Pass** |
| Verify numeric usability rating submission (FR-6.2 / UC-17) | Feedback tab open | 1. Select rating star '5'<br>2. Submit feedback | Numeric score (1-5) validated and stored alongside feedback message | **Pass** |
| Verify feedback persistence with timestamps (FR-6.3 / UC-17) | Feedback submitted | 1. Query feedbacks table in Supabase | Record contains created_at timestamp, user_id, rating, and feedback text for evaluation analysis | **Pass** |

---

## 5. Functional Testing: Project Member Scope (Collaborator / Reviewer)
| Test Scenario | Pre-requisites | Test Steps | Expected Result | Pass/Fail |
| :--- | :--- | :--- | :--- | :---: |
| Verify Member read/edit access to assigned specification | Authenticated user (Assigned Project Member) | 1. Open assigned project<br>2. Edit requirement description<br>3. Attempt to delete section | Member can edit requirements in active sections; section deletion and member management controls are hidden | **Pass** |
| Verify Member RTM inspection | Authenticated user (Assigned Project Member) | 1. Navigate to Traceability tab<br>2. Inspect linkage grid | Member can view matrix and filter by specification level to verify traceability | **Pass** |
| Verify Member feedback and rating submission | Authenticated user (Assigned Project Member) | 1. Open feedback tab<br>2. Submit usability score and comments | Member feedback successfully persisted for analysis by project leadership and researchers | **Pass** |

---

## 6. Non Functional Module
**Rating Scale:**  
1 - Does not meet requirement (Fail)  
2 - Below expectations  
3 - Meets expectations  
4 - Exceeds expectations  
5 - Excellent performance  

| Aspect | Rating |
| :--- | :--- |
| **Portability:** Verify that the web interface layout automatically adjusts to fit correctly on desktop monitors (1920x1080), laptop screens (1366x768), and tablet displays without cutting off buttons or editor controls. | [ / ] 5 - Very Satisfied<br>[ ] 4 - Satisfied<br>[ ] 3 - Neutral<br>[ ] 2 - Dissatisfied<br>[ ] 1 - Very Dissatisfied |
| **Usability:** Evaluate how easy it is for a robotics engineer or collaborator to navigate the 8-tab workspace, author requirements, and view traceability without needing complex prior training. | [ / ] 5 - Very Satisfied<br>[ ] 4 - Satisfied<br>[ ] 3 - Neutral<br>[ ] 2 - Dissatisfied<br>[ ] 1 - Very Dissatisfied |
| **Performance:** Verify that the website loads within 3 seconds after logging in and debounced auto-saving completes smoothly within 800ms without freezing the editor. | [ / ] 5 - Very Satisfied<br>[ ] 4 - Satisfied<br>[ ] 3 - Neutral<br>[ ] 2 - Dissatisfied<br>[ ] 1 - Very Dissatisfied |

---

## 7. Scenario Testing

### Flow 1: Creating a Project and Initializing Specification Types
| No. | Test Item | Actual Result (Pass/Fail) |
| :---: | :--- | :---: |
| 1 | Authenticated user logs in and navigates to Dashboard | **PASS** |
| 2 | User clicks 'Create Project' button and modal appears | **PASS** |
| 3 | User enters project title 'Humanoid Bipedal Locomotion Spec' | **PASS** |
| 4 | User selects specification types (BusinessRS, StakeholderRS, SystemRS, SoftwareRS) | **PASS** |
| 5 | User clicks 'Create' to initialize the project database record (assigned as Project Leader) | **PASS** |
| 6 | System redirects to the new project workspace with active tabs configured | **PASS** |

### Flow 2: Hierarchical Section and Tabular Requirement Authoring
| No. | Test Item | Actual Result (Pass/Fail) |
| :---: | :--- | :---: |
| 1 | User navigates to SystemRS tab in workspace | **PASS** |
| 2 | User selects section 3.1 and clicks '+ Add Subsection' | **PASS** |
| 3 | System automatically assigns hierarchical title ID '3.1.2' | **PASS** |
| 4 | User types contextual specification in TipTap editor; auto-save badge updates | **PASS** |
| 5 | User clicks '+ Add Requirement' in tabular card section | **PASS** |
| 6 | User enters Req ID 'REQ-SYS-01', Description, Priority 'High', and V&V 'Test' | **PASS** |
| 7 | User clicks Save; requirement persists with discrete database record | **PASS** |

### Flow 3: Establishing Cross-Level Traceability in RTM
| No. | Test Item | Actual Result (Pass/Fail) |
| :---: | :--- | :---: |
| 1 | User navigates to Traceability Matrix tab | **PASS** |
| 2 | User reviews matrix grid mapping BusinessRS to SystemRS | **PASS** |
| 3 | User clicks intersection cell to link REQ-BUS-01 with REQ-SYS-01 | **PASS** |
| 4 | System creates bidirectional trace link; both requirement cards reflect mutual link | **PASS** |
| 5 | User verifies orphan requirement counter decrements accordingly | **PASS** |

### Flow 4: One-Click SRS Compilation and DOCX/PDF Export
| No. | Test Item | Actual Result (Pass/Fail) |
| :---: | :--- | :---: |
| 1 | User navigates to Export tab | **PASS** |
| 2 | User selects desired specification levels (All 4 levels) | **PASS** |
| 3 | User clicks 'Export to Word (.docx)' button | **PASS** |
| 4 | Backend compiles document and browser triggers native .docx download | **PASS** |
| 5 | User opens downloaded .docx in Microsoft Word; verifies cover page, TOC, and tables | **PASS** |
| 6 | User clicks 'Export to PDF' button and verifies identical layout in PDF viewer | **PASS** |

---

## 8. Acceptance Sign Off

I hereby confirm that the User Acceptance Testing (UAT) for the Humanoid Robotics Requirement Specification Platform (HumanoidReqSpecApp) has been conducted successfully. The system meets all specified functional requirements across the evaluated modules and conforms to the expected operational standards.

| Collaborator Sign-Off | Candidate Acknowledgment |
| :--- | :--- |
| **Authorized Signature:**<br><br><br>_____________________________________<br><br>**Name:** Prof. / Dr. [Collaborator Name]<br>**Position:** Senior Research Fellow / Systems Architect<br>**Organization:** EUREKA Robotics Centre (UK)<br>**Date:** 2026-02-15 | **Authorized Signature:**<br><br><br>_____________________________________<br><br>**Name:** Tan Zhen Yu<br>**Matric No:** 22004845 / U2005342<br>**Faculty:** FCSIT, Universiti Malaya<br>**Date:** 2026-02-15 |
