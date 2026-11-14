# Backend Utility & Seeding Scripts

This directory contains migration and seeding helper scripts used to populate sample Humanoid Requirement Specification data (such as the Humanoid Tourist Guide / HTG sample project) into the Supabase database.

## Environment Variables

These scripts automatically read credentials from `.env` (in `frontend/.env` or `backend/.env`):

- `VITE_SUPABASE_URL` / `SUPABASE_URL`: Your Supabase Project URL.
- `VITE_SUPABASE_ANON_KEY` / `SUPABASE_ANON_KEY`: Your Supabase Anon Key.
- `SEED_USER_EMAIL` / `SUPABASE_USER_EMAIL`: Email of the registered user (defaults to `zhenyu01170@gmail.com`).
- `SEED_USER_PASSWORD` / `SUPABASE_USER_PASSWORD`: Password of the registered user.
- `SEED_PROJECT_ID`: Default project UUID (automatically falls back to your latest project if omitted).

---

## Live Demonstration Scripts (Fast & Modular)

You can choose to seed either the **entire document at once**, or **section by section** during your live project presentation!

### 1. All-in-One Master Seeder
Populates all **106 document sections**, **20 structured requirements with end-to-end RTM traceability**, and **24 document setup entries** in seconds:
```bash
# In frontend or backend folder:
npm run seed:all

# Target a specific project by name:
npm run seed:all -- "Humanoid Tourist Guide"

# Create a brand new project on the fly and populate it:
npm run seed:all -- --new "My Live Demo Project"
```

---

### 2. Section-by-Section Modular Seeders

Run these individual scripts when you want to demonstrate populating specific sections step-by-step:

#### **Section 1: Document Details & Formal References**
Populates document metadata (Version v1.7, Approvers), 1.5.1 Compliance Standards (ISO 13482, IEEE 29148), 1.5.2 Guidance Documents, 1.6 Terms & Definitions (Glossary), and 1.7 Acronyms & Abbreviations.
```bash
npm run seed:setup
# or: npm run seed:sec1
# or: node backend/scripts/seed_section_1_setup.js
```

#### **Section 2: Requirements Traceability Matrix (RTM) & 20 Requirements**
Populates the 20 structured requirements across all 4 levels (BR, UC, HR, FR, SR) with formal V&V methods (Inspection, Test, Demonstration, Analysis) and bidirectional trace linkages.
```bash
npm run seed:rtm
# or: npm run seed:sec2
# or: node backend/scripts/seed_section_2_rtm.js
```

#### **Section 3: Business Requirements Specification (BusinessRS)**
Populates all 21 sections of BusinessRS (3.1 to 3.9), including Business Mission & Goals, Major Stakeholders Matrix Table, Operational Policies, Operational Constraints, and Preliminary Operational Scenarios with Sequence Flows.
```bash
npm run seed:business
# or: npm run seed:sec3
# or: node backend/scripts/seed_section_3_business.js
```

#### **Section 4: Stakeholder Requirements Specification (StakeholderRS)**
Populates all 15 sections of StakeholderRS (4.1 to 4.5), including System Processes Matrix Table (SP-1.1 to SP-3.2), Safety Policies & Rules, Operational Modes & States Table, and Use Case Scenarios.
```bash
npm run seed:stakeholder
# or: npm run seed:sec4
# or: node backend/scripts/seed_section_4_stakeholder.js
```

#### **Section 5: System Requirements Specification (SystemRS)**
Populates all 43 sections of SystemRS (5.1 to 5.6), including High-Level Context Architecture, External Hardware Interfaces, Unitree G1 Actuator & Sensor Specification Tables, ISO 13482 Safety Tables, and Non-Functional Quality Matrices.
```bash
npm run seed:system
# or: npm run seed:sec5
# or: node backend/scripts/seed_section_5_system.js
```

#### **Section 6: Software Requirements Specification (SoftwareRS)**
Populates all 27 sections of SoftwareRS (6.1 to 6.12), including ROS2 Humble Architecture Diagram, Nav2 Parameter Tables, Speech & Vision Pipelines, Software Interface Tables, State Transition Flows, and Sequence Diagrams.
```bash
npm run seed:software
# or: npm run seed:sec6
# or: node backend/scripts/seed_section_6_software.js
```

---

## Targeting Options (Available for ALL Scripts)

All modular scripts support the same arguments:
1. **Default (No arguments):** Automatically seeds into the most recently created or active project in your Supabase account.
   ```bash
   npm run seed:business
   ```
2. **Target by Project Name:**
   ```bash
   npm run seed:business -- "Humanoid Tourist Guide"
   ```
3. **Target by Project UUID:**
   ```bash
   npm run seed:business -- ca8f82ef-ffa2-4be0-99b6-a8f5d268fde9
   ```
4. **Create a New Project on the Fly:**
   ```bash
   npm run seed:business -- --new "Demo Unitree G1"
   ```

---

## Core Files Overview

- `demoSeederCore.js`: High-performance shared engine that handles batch updates, Supabase auth, and intelligent project resolution.
- `htg_demo_dataset.json`: Golden dataset containing all 106 sections, 20 requirements, and 24 setup items extracted from the HTG specification.
- `export_htg_full.js`: Exports the complete specification into DOCX and PDF formats.
