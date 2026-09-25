# HumanoidReqSpecApp

> **A Web-Based Platform for Multi-Level Requirement Specification of Humanoid Robots**  
> Developed as part of Final Year Project (FYP), Faculty of Computer Science and Information Technology, Universiti Malaya.

---

## 📖 Table of Contents
- [About the Website](#-about-the-website)
  - [Background & Motivation](#background--motivation)
  - [The Four-Level Hierarchy](#the-four-level-hierarchy)
  - [Core Advantages](#core-advantages)
- [Key Features](#-key-features)
- [Comprehensive User Guide](#-comprehensive-user-guide)
  - [1. Account Registration & User Profile](#1-account-registration--user-profile)
  - [2. Dashboard Navigation](#2-dashboard-navigation)
  - [3. Creating a New Project](#3-creating-a-new-project)
  - [4. Authoring Requirements & Sections](#4-authoring-requirements--sections)
  - [5. Using the Guidelines & Handbook Drawer](#5-using-the-guidelines--handbook-drawer)
  - [6. Managing Terms, Acronyms & References](#6-managing-terms-acronyms--references)
  - [7. Requirement Traceability Matrix (RTM)](#7-requirement-traceability-matrix-rtm)
  - [8. Team Collaboration & Review Feedback](#8-team-collaboration--review-feedback)
  - [9. Digital Signatures & Approvals](#9-digital-signatures--approvals)
  - [10. Exporting Production-Ready PDF & DOCX](#10-exporting-production-ready-pdf--docx)
- [Technology Stack](#-technology-stack)
- [Installation & Quick Start](#-installation--quick-start)
  - [Prerequisites](#prerequisites)
  - [Database Setup (Supabase)](#database-setup-supabase)
  - [Frontend Setup](#frontend-setup)
  - [Backend Setup](#backend-setup)
- [Repository Structure](#-repository-structure)
- [License & Acknowledgements](#-license--acknowledgements)

---

## 🤖 About the Website

### Background & Motivation
Engineering requirements for **Humanoid Robots** is significantly more challenging than conventional software projects. Humanoid systems demand seamless co-design across mechanical kinematics, sensorimotor control, embedded electronics, real-time safety protocols, and embodied artificial intelligence. 

Traditional requirements tools fall short:
- **Industrial tools (e.g. IBM DOORS Next)**: Prohibitively expensive and overly complex for academic or agile engineering teams.
- **Agile issue trackers (e.g. Jira)**: Geared towards sprint backlogs rather than structured, formal specifications with multi-level rigor.
- **Generic word processors**: Lack automated traceability, enforce no domain guidelines, and lead to inconsistent document formatting.

**HumanoidReqSpecApp** solves this problem by providing a purpose-built, collaborative web environment aligned with the **ISO/IEC/IEEE 29148** standard and the official **Humanoid-ReqSpec-Template**.

---

### The Four-Level Hierarchy
The platform organizes requirements across four distinct hierarchical layers:

```
┌────────────────────────────────────────────────────────┐
│ 1. Business Requirements Specification (BusinessRS)    │
│    • High-level mission, business scope, ROI, and      │
│      operational concept (ConOps)                      │
└──────────────────────────┬─────────────────────────────┘
                           │ satisfies
┌──────────────────────────▼─────────────────────────────┐
│ 2. Stakeholder Requirements Specification (StakeholderRS)│
│    • User personas, operational scenarios, constraints,│
│      and stakeholder expectations                      │
└──────────────────────────┬─────────────────────────────┘
                           │ satisfies
┌──────────────────────────▼─────────────────────────────┐
│ 3. System Requirements Specification (SystemRS)        │
│    • Functional & non-functional system capabilities,  │
│      physical/electrical constraints, kinematics       │
└──────────────────────────┬─────────────────────────────┘
                           │ satisfies
┌──────────────────────────▼─────────────────────────────┐
│ 4. Software Requirements Specification (SoftwareRS)    │
│    • Software modules, computer vision, motion control, │
│      AI decision algorithms, communications & APIs     │
└────────────────────────────────────────────────────────┘
```

---

### Core Advantages
1. **Domain-Specific Guidance**: Real-time context instructions and IEEE standard guidelines available on every section via a persistent Handbook drawer.
2. **Automated Bi-Directional Traceability**: Real-time traceability matrix (RTM) linking Business $\leftrightarrow$ Stakeholder $\leftrightarrow$ System $\leftrightarrow$ Software requirements.
3. **Structured & Rich-Text Authoring**: Seamlessly combine rich descriptive prose, sequence diagrams, and mathematical formulas with structured requirement tables.
4. **Publication-Grade Publishing**: One-click export to IEEE-standard PDF and DOCX reports with automated Table of Contents, List of Figures, List of Tables, and digital signatures.

---

## ✨ Key Features

- **Dynamic Section Navigation**: Full tree outline with section enable/disable toggles and automated real-time sequential renumbering.
- **Dual-Mode Block Editor**: 
  - Rich Text WYSIWYG editor (Jodit) for section narratives, image embeds, and formatting.
  - Granular Requirement Entry Table with auto-generated IDs (`BR_1`, `StkR_1`, `SyR_1`, `SwR_1`), MoSCoW/priority tagging, validation methods (V&V), and parent requirement linkage.
- **Interactive Traceability Matrix (RTM)**: Visual matrix mapping forward and backward dependencies, complete with coverage statistics and gap indicators.
- **Centralized Project Glossary**: Dedicated tabs for **Terms and Definitions**, **Acronyms and Abbreviations**, **Compliance References**, and **Guidance References**.
- **Collaborative Review & Feedback**: In-context feedback threads for team reviewers and supervisors with status tracking (`Pending`, `Resolved`).
- **Digital Sign-Off Workflow**: Canvas-based digital signature pad, company stamp / seal upload, and approval date stamping.
- **High-Fidelity Document Generation**: Headless Chrome (Puppeteer) engine generating standard A4 PDFs and DOCX documents with selectable margin presets (Normal, Narrow, Moderate, Wide) and typography (Times New Roman, Arial, Calibri, Segoe UI, Georgia).
- **Responsive Dark & Light Mode**: Tailored dark theme with instantaneous toggle and preference persistence.

---

## 📘 Comprehensive User Guide

### 1. Account Registration & User Profile
1. Open the application in your browser (`http://localhost:5173`).
2. Click **Register** on the navigation bar or login screen.
3. Enter your **Full Name**, **Email Address**, and a secure **Password**.
4. Upon signing in, click the **Profile** icon in the header to:
   - Upload a custom avatar profile image.
   - Update your professional title and biography.
   - Change or reset your account password.

---

### 2. Dashboard Navigation
The **Dashboard** serves as your mission control:
- **Project Cards**: Displays all specification projects you have created or are collaborating on.
- **Status Badges**: Easily identify project lifecycle stages:
  - `Draft`: Initial drafting stage.
  - `In Progress`: Active editing, collaborative review, and requirement structuring.
  - `Completed`: Finalized, digitally signed, and approved for implementation.
- **Quick Actions**: Access project view, edit metadata, or create a brand-new specification.

---

### 3. Creating a New Project
1. From the Dashboard, click the **+ Create Project** button.
2. Fill in the document identification details:
   - **Project Name**: e.g., `Humanoid Tourist Guide (HTG)`.
   - **Humanoid Robot Name**: e.g., `RoboGuide-v1`.
   - **Acquirer / Organization**: e.g., `National Science Centre`.
   - **Document Version**: Default `v1.0` (supports Major, Minor, and Patch versions).
   - **Release Date**: Target publishing or milestone date.
   - **Keywords**: Comma-separated indexing terms (e.g., `Humanoid, SLAM, Natural Language Interaction`).
   - **Approvers List**: Names and roles of supervisors, project leads, and stakeholders required for formal sign-off.
3. **Select Active Requirement Types**:
   - Check the specification levels your project requires (e.g. all 4 levels: BusinessRS, StakeholderRS, SystemRS, SoftwareRS).
4. Click **Create Project** to generate the template workspace.

---

### 4. Authoring Requirements & Sections
Inside the **Project View**, the workspace is divided into intuitive tabs:

#### A. Section Outline & Renumbering
- The left sidebar displays the complete section hierarchy according to the selected requirement standard.
- Use the **eye/toggle icon** next to optional sub-sections to include or exclude them. The platform **automatically renumbers** remaining sections sequentially without breaking cross-references.
- Click **+ Add Custom Sub-Section** to create domain-specific sections where needed.

#### B. Editing Narratives (Rich Text)
- Click any section in the tree to open its editor.
- Use the WYSIWYG editor toolbar to format headers, bold/italic text, bullet points, hyperlinks, and insert technical diagrams or sequence charts with captions.
- Changes auto-save or can be committed using the **Save Changes** button.

#### C. Entering Structured Requirements
- Below the narrative editor, locate the **Requirements Table**.
- Click **+ Add Requirement** to insert a new formal requirement entry:
  - **Req ID**: Automatically generated based on the section level (e.g., `BR_1` for Business, `SyR_1` for System).
  - **Description**: Precise statement using formal wording (e.g., *"The humanoid robot SHALL navigate through crowded tourist walkways at speeds up to 1.2 m/s."*).
  - **Priority**: Select priority level (`Must Have`, `Should Have`, `Could Have`, `Won't Have` or `High`, `Medium`, `Low`).
  - **Verification & Validation (V&V)**: Define testing criteria (e.g., *Test, Inspection, Analysis, Demonstration*).
  - **Parent Linkage**: Select the upstream requirement ID to maintain traceability (e.g., link `SyR_3` back to `StkR_1`).

---

### 5. Using the Guidelines & Handbook Drawer
Never get stuck on what to write:
1. Click the **Handbook / Guidelines (📖)** button in the upper toolbar or alongside any section title.
2. An interactive sliding drawer opens with the official IEEE / Humanoid Specification guidelines:
   - **Section Objective**: What this section must communicate.
   - **Standard IEEE Prompts**: Official guidelines for the section.
   - **Illustrative Figures & Diagrams**: Reference architecture figures and use-case examples.
   - **Writing Tips & Best Practices**: Concrete dos and don'ts for requirement engineers.

---

### 6. Managing Terms, Acronyms & References
Navigate to the front-matter tabs in Project View:
- **Terms and Definitions**: Maintain clarity by defining domain terms (e.g., *"End-Effector: The device at the end of a robotic arm"*).
- **Acronyms and Abbreviations**: List abbreviations used throughout the document (e.g., *ROS: Robot Operating System*).
- **References (Compliance & Guidance)**:
  - **Compliance References**: Legally binding safety standards and directives (e.g., *ISO 13482:2014 Safety requirements for personal care robots*).
  - **Guidance References**: Advisory frameworks and academic references.

---

### 7. Requirement Traceability Matrix (RTM)
1. Switch to the **Requirement Traceability Matrix** tab.
2. The interactive matrix correlates requirements across all active levels:
   $$\text{Business Requirement (BR)} \longrightarrow \text{Stakeholder Need (StkR)} \longrightarrow \text{System Spec (SyR)} \longrightarrow \text{Software Spec (SwR)}$$
3. **Traceability Indicators**:
   - Check coverage status and identify any orphan requirements that lack forward or backward linkages.
   - Filter by requirement level or search for specific requirement IDs.

---

### 8. Team Collaboration & Review Feedback
1. Switch to the **Feedback** tab or click the feedback bubble on any individual section.
2. **Add Comments**: Type constructive feedback, request clarifications, or suggest edits.
3. **Track Status**: Flag comments as `Pending` or mark them `Resolved` once edits are completed.
4. **Role Permissions**: Project Leaders can manage project settings and assign member permissions.

---

### 9. Digital Signatures & Approvals
1. When the specification is finalized, click the **Sign Document (✍️)** button.
2. In the **Signature Modal**:
   - Select your approver role.
   - Draw your signature directly using your mouse, trackpad, or stylus on the interactive digital canvas.
   - Optionally upload or stamp an official organizational chop / seal.
3. Click **Submit Signature** to attach the cryptographic timestamp and visual seal to the document.

---

### 10. Exporting Production-Ready PDF & DOCX
1. Click the **Export Document (📥)** button in the workspace toolbar.
2. Choose your document format:
   - **PDF Document**: Pixel-perfect layout with automated cover page, Document Information table, hierarchical Table of Contents, List of Figures/Tables, and embedded signature blocks.
   - **Word Document (.docx)**: Fully editable Microsoft Word file with styled heading tiers, formatted tables, and header/footer integration.
3. Configure your export preferences:
   - **Margin Presets**: Normal (1.0 in), Narrow (0.5 in), Moderate, or Wide.
   - **Font Style**: Times New Roman, Calibri, Arial, Segoe UI, or Georgia.
4. Click **Generate Export**. Your completed specification document will download directly to your machine.

---

## 💻 Technology Stack

| Layer | Technologies |
|---|---|
| **Frontend UI** | React 18, Vite, Tailwind CSS, Lucide React Icons |
| **Rich-Text Editor** | Jodit Editor Component, Custom Block Editor |
| **Backend Service** | Node.js, Express.js |
| **Document Generation** | Puppeteer (Headless Chrome PDF), `docx` library (native Word XML) |
| **Database & Auth** | Supabase (PostgreSQL with Row-Level Security & Triggers) |
| **Styling & Theme** | Modern Glassmorphic CSS, Dynamic Light/Dark Mode |

---

## 🛠️ Installation & Quick Start

### Prerequisites
- [Node.js](https://nodejs.org/) (version 18.0.0 or higher recommended)
- [npm](https://www.npmjs.com/) (version 9 or higher)
- A free [Supabase](https://supabase.com/) account

---

### Database Setup (Supabase)
For complete details, refer to the [Database Setup Guide](docs/DATABASE_SETUP.md).

1. Log in to your [Supabase Dashboard](https://supabase.com/dashboard) and click **New Project**.
2. Navigate to the **SQL Editor** in your Supabase project.
3. Copy the entire contents of [`supabase_schema.sql`](supabase_schema.sql) and execute it.
4. From **Project Settings > API**, note your:
   - **Project URL**
   - **Project Anon / Public Key**

---

### Frontend Setup
1. Open your terminal and navigate to the `frontend` directory:
   ```bash
   cd frontend
   ```
2. Install dependencies:
   ```bash
   npm install
   ```
3. Create your local environment configuration:
   ```bash
   cp .env.example .env
   ```
4. Edit `frontend/.env` with your Supabase credentials:
   ```env
   VITE_SUPABASE_URL=https://your-project-id.supabase.co
   VITE_SUPABASE_ANON_KEY=your-actual-anon-key
   ```
5. Start the frontend development server:
   ```bash
   npm run dev
   ```
   The application is now running at `http://localhost:5173`.

---

### Backend Setup
1. Open a new terminal window and navigate to the `backend` directory:
   ```bash
   cd backend
   ```
2. Install dependencies:
   ```bash
   npm install
   ```
3. Start the export engine:
   ```bash
   npm run dev
   ```
   The backend export service is now running at `http://localhost:5000`.

---

## 📁 Repository Structure

```text
HumanoidReqSpecApp/
├── README.md                      # Primary project overview & user guide
├── supabase_schema.sql            # Master Supabase DDL (schema, tables, RLS policies)
├── .gitignore                     # Git ignore rules for node_modules, credentials, and PDFs
│
├── backend/
│   ├── server.js                  # Express API server entry point
│   ├── routes/
│   │   └── exportRoutes.js        # High-fidelity PDF & DOCX export pipeline
│   ├── scripts/                   # Utility, migration, and sample seeding scripts
│   │   ├── README.md              # Script usage instructions
│   │   ├── supabaseHelper.js      # Safe credential loader for utility scripts
│   │   └── seed_*.js              # Database population helpers
│   ├── package.json               # Backend dependencies
│   └── package-lock.json
│
├── frontend/
│   ├── index.html                 # HTML entry point
│   ├── vite.config.js             # Vite configuration
│   ├── tailwind.config.js         # Tailwind CSS styling configuration
│   ├── .env.example               # Template environment configuration
│   ├── public/                    # Static assets & handbook diagram figures
│   ├── src/
│   │   ├── App.jsx                # Client-side router & main layout
│   │   ├── main.jsx               # React DOM initialization
│   │   ├── index.css              # Global styles & design tokens
│   │   ├── supabaseClient.js      # Initialized Supabase client instance
│   │   ├── templateSchema.js      # Humanoid-ReqSpec section definitions
│   │   ├── components/            # Reusable UI components
│   │   │   ├── BlockEditor.jsx    # Dual-mode narrative & table requirement editor
│   │   │   ├── TraceabilityMatrix.jsx # RTM visualization component
│   │   │   ├── TemplateHandbook.jsx   # Live guidelines & handbook drawer
│   │   │   ├── SignatureModal.jsx # Digital signature & chop modal
│   │   │   └── JoditEditorComponent.jsx # WYSIWYG editor wrapper
│   │   ├── pages/                 # Full-page views
│   │   │   ├── Dashboard.jsx      # Project overview dashboard
│   │   │   ├── CreateProject.jsx  # New project wizard
│   │   │   ├── EditProject.jsx    # Project metadata editor
│   │   │   ├── ProjectView.jsx    # Primary specification editing workspace
│   │   │   ├── Feedback.jsx       # Collaborative review & comment tracker
│   │   │   ├── Profile.jsx        # User profile settings
│   │   │   ├── Login.jsx          # User login
│   │   │   ├── Register.jsx       # User registration
│   │   │   └── ForgotPassword.jsx # Password recovery
│   │   ├── context/               # Global state contexts (AuthContext, ThemeContext)
│   │   └── utils/                 # Utility helpers & guidelines database
│   └── package.json
│
├── docs/
│   ├── DATABASE_SETUP.md          # Step-by-step Supabase database configuration guide
│   ├── reports/                   # Academic thesis reports and project documentation
│   └── ui-design/                 # UI/UX wireframes and mockups
│
├── exports/                       # Generated PDF/DOCX files (git-ignored)
└── scripts/
    └── extraction/                # PDF text & guideline extraction utilities
```

---

## 🛡️ License & Acknowledgements

- **Developer**: Tan Zhen Yu (Faculty of Computer Science and Information Technology, Universiti Malaya).
- **Project**: Final Year Project (FYP) — *A Web Application for Requirement Specification of Humanoid Robots*.
- **Standards Basis**: Conforms to **ISO/IEC/IEEE 29148:2018** (Systems and software engineering — Life cycle processes — Requirements engineering) and the **Humanoid-ReqSpec-Template**.
