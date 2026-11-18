# Supabase Database Setup & Schema Guide

HumanoidReqSpecApp uses [Supabase](https://supabase.com/) as its backend database, authentication provider, and storage solution.

The complete database schema DDL is located in the project root:
[`supabase_schema.sql`](file:///c:/Users/zheny/FYP/supabase_schema.sql)

---

## 1. Quick Setup Instructions

### Step 1: Create a Supabase Project
1. Log in to your [Supabase Dashboard](https://supabase.com/dashboard).
2. Click **New Project** and choose a name and secure database password.
3. Once provisioned, navigate to **Project Settings > API** to find your:
   - **Project URL** (`https://<project-id>.supabase.co`)
   - **Anon / Public Key** (`eyJ...`)

### Step 2: Initialize Database Schema
1. In the Supabase Dashboard, open the **SQL Editor** from the left sidebar.
2. Open [`supabase_schema.sql`](file:///c:/Users/zheny/FYP/supabase_schema.sql) from the root of this repository.
3. Paste the entire contents into the SQL Editor and click **Run**.
4. This will create:
   - All necessary relational tables
   - Foreign key constraints with cascading deletes
   - Automated triggers (e.g. creating user profile on sign-up)
   - Row-Level Security (RLS) policies protecting user data

### Step 3: Configure Environment Variables
Copy `frontend/.env.example` to `frontend/.env`:
```bash
cp frontend/.env.example frontend/.env
```
Update `frontend/.env` with your project credentials:
```env
VITE_SUPABASE_URL=https://your-project-id.supabase.co
VITE_SUPABASE_ANON_KEY=your-supabase-anon-key
```

### Step 4: Configure Storage (Optional)
If using file uploads (such as avatars, signature chops, or custom figures):
1. In Supabase Dashboard, navigate to **Storage**.
2. Ensure the required public bucket (e.g. `avatars` or `project-assets`) is enabled or created as specified in your configuration.

---

## 2. Database Schema Entities

| Table | Description |
|---|---|
| `profiles` | Stores user profiles linked to `auth.users`, including name, avatar, and bio. |
| `projects` | Central humanoid requirement specification projects (name, version, acquirer, status, approvers). |
| `project_members` | Role-based collaboration join table (`Leader` or `Member`). |
| `document_sections` | Rich-text HTML content for each template section (BusinessRS, StakeholderRS, SystemRS, SoftwareRS). |
| `requirements` | Granular requirements with IDs (e.g. `BR_1`, `SR_1`), priority, V&V method, and parent linkages. |
| `terms_definitions` | Glossary terms and definitions per project. |
| `acronyms_abbreviations` | Acronyms and abbreviations per project. |
| `compliance_references` | Regulatory and compliance reference documents. |
| `guidance_references` | Advisory and non-binding reference documents. |
| `feedbacks` | Reviewer and collaborator comments/feedback per project section. |
| `signatures` | Digital approval signatures and timestamps for exported documents. |

---

## 3. Row-Level Security (RLS) Policies

All tables enforce strict Row-Level Security:
- **Profiles**: Readable by authenticated users; editable only by the owning user.
- **Projects & Sections**: Readable and editable only by project members and project creators.
- **Requirements & Glossaries**: Scoped to project members.
