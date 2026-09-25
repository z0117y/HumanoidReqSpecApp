# Backend Utility & Seeding Scripts

This directory contains migration and seeding helper scripts used to populate sample Humanoid Requirement Specification data (such as the HTG sample project) into the Supabase database.

## Environment Variables

These scripts utilize `supabaseHelper.js`, which reads configuration from `.env` (either in `frontend/.env` or `backend/.env`):

- `VITE_SUPABASE_URL` / `SUPABASE_URL`: Your Supabase Project URL.
- `VITE_SUPABASE_ANON_KEY` / `SUPABASE_ANON_KEY`: Your Supabase Anon Key.
- `SEED_USER_EMAIL` / `SUPABASE_USER_EMAIL`: Email of the registered user running the script.
- `SEED_USER_PASSWORD` / `SUPABASE_USER_PASSWORD`: Password of the registered user.
- `SEED_PROJECT_ID`: The project UUID to seed or update (defaults to the sample HTG project).

## Scripts Overview

- `check_db_sections.js`: Verifies document sections currently in Supabase for the project.
- `fix_sections.js`: Adjusts section titles (e.g. 3.3, 3.4, 3.9) to conform to the template standard.
- `add_diagrams_382.js`: Embeds sequence diagrams into Section 3.8.2.
- `seed_section_4_tables.js`: Seeds Stakeholder Requirements Specification tables (Section 4).
- `seed_section_5_tables.js`: Seeds System Requirements Specification tables (Section 5).
- `seed_section_6_tables.js`: Seeds Software Requirements Specification tables (Section 6).
- `seed_htg_diagrams_and_rtm.js`: Seeds diagram figures and Requirement Traceability Matrix items.
- `update_htg_tables.js`: Updates all table data across the project sections.
- `export_htg_full.js`: Programmatically calls the backend export service to generate complete PDF and DOCX reports in the `exports/` folder.
- `htg_sections_content.json`: Cached JSON representation of document sections.
- `htg_toc_map.json`: Table of contents mapping for sections.
