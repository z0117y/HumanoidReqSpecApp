-- ========================================================
-- Supabase Schema Initialization for HumanoidReqSpecApp
-- ========================================================

-- Enable UUID generation extension
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- 1. Profiles Table (Linked to auth.users)
CREATE TABLE IF NOT EXISTS public.profiles (
    id uuid REFERENCES auth.users ON DELETE CASCADE PRIMARY KEY,
    email text NOT NULL UNIQUE,
    username text,
    profile_image_url text,
    description text,
    created_at timestamptz DEFAULT now(),
    updated_at timestamptz DEFAULT now()
);

-- Enable RLS for Profiles
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

-- Profiles Policies
DROP POLICY IF EXISTS "Allow public read access to profiles" ON public.profiles;
DROP POLICY IF EXISTS "Read profiles" ON public.profiles;
CREATE POLICY "Read profiles" 
    ON public.profiles FOR SELECT 
    USING (auth.role() = 'authenticated');

DROP POLICY IF EXISTS "Allow users to update their own profile" ON public.profiles;
CREATE POLICY "Allow users to update their own profile" 
    ON public.profiles FOR UPDATE 
    USING (auth.uid() = id);

-- Trigger to automatically create profile on sign up
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger AS $$
BEGIN
    INSERT INTO public.profiles (id, email, username)
    VALUES (
        new.id,
        new.email,
        COALESCE(new.raw_user_meta_data->>'name', split_part(new.email, '@', 1))
    );
    RETURN new;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

CREATE OR REPLACE TRIGGER on_auth_user_created
    AFTER INSERT ON auth.users
    FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();


-- 2. Projects Table
CREATE TABLE IF NOT EXISTS public.projects (
    project_id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
    project_name text NOT NULL,
    humanoid_name text NOT NULL,
    acquirer text,
    description text,
    keywords text,
    doc_version text DEFAULT '1.0',
    release_date date,
    approvers text,
    written_by text,
    reviewed_by text,
    active_req_types text[] DEFAULT ARRAY['Business Requirements', 'System Requirements']::text[],
    status text DEFAULT 'Draft' CHECK (status IN ('Draft', 'In Progress', 'Completed')),
    created_by uuid REFERENCES public.profiles(id),
    created_at timestamptz DEFAULT now()
);


-- 3. Project Members Table (Join Table)
CREATE TABLE IF NOT EXISTS public.project_members (
    pm_id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
    project_id uuid REFERENCES public.projects(project_id) ON DELETE CASCADE,
    user_id uuid REFERENCES public.profiles(id) ON DELETE CASCADE,
    role text CHECK (role IN ('Leader', 'Member')) DEFAULT 'Member',
    joined_at timestamptz DEFAULT now(),
    UNIQUE(project_id, user_id)
);

ALTER TABLE public.project_members ENABLE ROW LEVEL SECURITY;

-- Helper function to check project membership & creator status without RLS recursion
CREATE OR REPLACE FUNCTION public.is_project_member(pid uuid)
RETURNS boolean LANGUAGE sql SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.project_members 
    WHERE project_id = pid AND user_id = auth.uid()
  )
  OR EXISTS (
    SELECT 1 FROM public.projects 
    WHERE project_id = pid AND created_by = auth.uid()
  );
$$;

DROP POLICY IF EXISTS "Read project members" ON public.project_members;
CREATE POLICY "Read project members" 
    ON public.project_members FOR SELECT 
    USING (public.is_project_member(project_id));

DROP POLICY IF EXISTS "Write project members" ON public.project_members;
DROP POLICY IF EXISTS "Insert project members" ON public.project_members;
CREATE POLICY "Insert project members" 
    ON public.project_members FOR INSERT 
    WITH CHECK (
        auth.role() = 'authenticated' AND 
        (project_id IN (SELECT project_id FROM public.projects WHERE created_by = auth.uid()) OR
         project_id IN (SELECT project_id FROM public.project_members WHERE user_id = auth.uid() AND role = 'Leader'))
    );

DROP POLICY IF EXISTS "Update project members" ON public.project_members;
CREATE POLICY "Update project members" 
    ON public.project_members FOR UPDATE 
    USING (
        auth.role() = 'authenticated' AND 
        (project_id IN (SELECT project_id FROM public.projects WHERE created_by = auth.uid()) OR
         project_id IN (SELECT project_id FROM public.project_members WHERE user_id = auth.uid() AND role = 'Leader'))
    );

DROP POLICY IF EXISTS "Delete project members" ON public.project_members;
CREATE POLICY "Delete project members" 
    ON public.project_members FOR DELETE 
    USING (
        auth.role() = 'authenticated' AND 
        (project_id IN (SELECT project_id FROM public.projects WHERE created_by = auth.uid()) OR
         project_id IN (SELECT project_id FROM public.project_members WHERE user_id = auth.uid() AND role = 'Leader'))
    );


-- Enable RLS for Projects
ALTER TABLE public.projects ENABLE ROW LEVEL SECURITY;

-- Projects Policies
DROP POLICY IF EXISTS "Allow authenticated users to read projects" ON public.projects;
DROP POLICY IF EXISTS "Read projects" ON public.projects;
CREATE POLICY "Read projects" 
    ON public.projects FOR SELECT 
    USING (
        auth.role() = 'authenticated' AND (
            created_by = auth.uid() OR
            project_id IN (SELECT project_id FROM public.project_members WHERE user_id = auth.uid())
        )
    );

DROP POLICY IF EXISTS "Allow members of project or creator to insert/update projects" ON public.projects;
DROP POLICY IF EXISTS "Insert projects" ON public.projects;
CREATE POLICY "Insert projects" 
    ON public.projects FOR INSERT 
    WITH CHECK (auth.role() = 'authenticated');

DROP POLICY IF EXISTS "Update projects" ON public.projects;
CREATE POLICY "Update projects" 
    ON public.projects FOR UPDATE 
    USING (
        auth.role() = 'authenticated' AND (
            created_by = auth.uid() OR
            project_id IN (SELECT project_id FROM public.project_members WHERE user_id = auth.uid())
        )
    );

DROP POLICY IF EXISTS "Delete projects" ON public.projects;
CREATE POLICY "Delete projects" 
    ON public.projects FOR DELETE 
    USING (
        auth.role() = 'authenticated' AND (
            created_by = auth.uid() OR
            project_id IN (SELECT project_id FROM public.project_members WHERE user_id = auth.uid() AND role = 'Leader')
        )
    );


-- 4. Document Sections Table
CREATE TABLE IF NOT EXISTS public.document_sections (
    doc_section uuid DEFAULT gen_random_uuid() PRIMARY KEY,
    project_id uuid REFERENCES public.projects(project_id) ON DELETE CASCADE,
    section_type text NOT NULL, -- e.g. 'BusinessRS', 'StakeholderRS', etc.
    section_id text NOT NULL, -- e.g. '3.1', '3.6.2'
    title text NOT NULL,
    content text, -- HTML content
    created_at timestamptz DEFAULT now(),
    UNIQUE(project_id, section_type, section_id)
);

ALTER TABLE public.document_sections ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Read document sections" ON public.document_sections;
CREATE POLICY "Read document sections" 
    ON public.document_sections FOR SELECT 
    USING (public.is_project_member(project_id));

DROP POLICY IF EXISTS "Write document sections" ON public.document_sections;
CREATE POLICY "Write document sections" 
    ON public.document_sections FOR ALL 
    USING (public.is_project_member(project_id));


-- 5. Requirements Table
CREATE TABLE IF NOT EXISTS public.requirements (
    requirement_id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
    project_id uuid REFERENCES public.projects(project_id) ON DELETE CASCADE,
    section_type text NOT NULL, -- e.g. 'BusinessRS'
    section_id uuid REFERENCES public.document_sections(doc_section) ON DELETE CASCADE,
    req_id text NOT NULL, -- e.g. 'BR_1'
    description text NOT NULL,
    priority text CHECK (priority IN ('High', 'Medium', 'Low', 'Must Have', 'Should Have', 'Could Have', 'Won\'t Have')) DEFAULT 'Medium',
    v_and_v text, -- validation method (renamed from vv)
    linkage text, -- parent req_id
    created_at timestamptz DEFAULT now(),
    UNIQUE(project_id, req_id)
);

ALTER TABLE public.requirements ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Read requirements" ON public.requirements;
CREATE POLICY "Read requirements" 
    ON public.requirements FOR SELECT 
    USING (public.is_project_member(project_id));

DROP POLICY IF EXISTS "Write requirements" ON public.requirements;
CREATE POLICY "Write requirements" 
    ON public.requirements FOR ALL 
    USING (public.is_project_member(project_id));


-- 6. Document Setup Table (Unified Glossary, Acronyms, & Compliance)
CREATE TABLE IF NOT EXISTS public.document_setup (
    setup_id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
    project_id uuid REFERENCES public.projects(project_id) ON DELETE CASCADE,
    entry_type text CHECK (entry_type IN ('Glossary', 'Acronym', 'Compliance', 'Guidance')) NOT NULL,
    key text NOT NULL, -- term, acronym abbreviation, or standard ID
    value text NOT NULL, -- definition or standard title
    created_at timestamptz DEFAULT now()
);

ALTER TABLE public.document_setup ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Read document_setup" ON public.document_setup;
CREATE POLICY "Read document_setup" 
    ON public.document_setup FOR SELECT 
    USING (public.is_project_member(project_id));

DROP POLICY IF EXISTS "Write document_setup" ON public.document_setup;
CREATE POLICY "Write document_setup" 
    ON public.document_setup FOR ALL 
    USING (public.is_project_member(project_id));


-- 7. Feedback Table
CREATE TABLE IF NOT EXISTS public.feedback (
    feedback_id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
    user_id uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
    name text,
    overall_rating integer CHECK (overall_rating BETWEEN 1 AND 5),
    usability_rating integer CHECK (usability_rating BETWEEN 1 AND 5),
    design_rating integer CHECK (design_rating BETWEEN 1 AND 5),
    features_rating integer CHECK (features_rating BETWEEN 1 AND 5),
    sentiment text,
    feedback_text text,
    created_at timestamptz DEFAULT now()
);

ALTER TABLE public.feedback ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Allow authenticated users to insert feedback" ON public.feedback;
CREATE POLICY "Allow authenticated users to insert feedback" 
    ON public.feedback FOR INSERT 
    WITH CHECK (auth.role() = 'authenticated');

DROP POLICY IF EXISTS "Allow authenticated users to read feedback" ON public.feedback;
CREATE POLICY "Allow authenticated users to read feedback" 
    ON public.feedback FOR SELECT 
    USING (auth.role() = 'authenticated');


-- ========================================================
-- 8. Supabase Storage Configuration (User Avatars)
-- ========================================================

-- Insert public bucket 'avatars' into storage.buckets if not exists
INSERT INTO storage.buckets (id, name, public)
VALUES ('avatars', 'avatars', true)
ON CONFLICT (id) DO NOTHING;

-- Enable storage policies (if policies are enabled on storage.objects)
-- Public read access
DROP POLICY IF EXISTS "Allow public read access to avatars" ON storage.objects;
CREATE POLICY "Allow public read access to avatars"
    ON storage.objects FOR SELECT
    USING (bucket_id = 'avatars');

-- Authenticated upload access
DROP POLICY IF EXISTS "Allow authenticated users to upload avatars" ON storage.objects;
CREATE POLICY "Allow authenticated users to upload avatars"
    ON storage.objects FOR INSERT
    WITH CHECK (bucket_id = 'avatars' AND auth.role() = 'authenticated');

-- Owner access (update/delete)
DROP POLICY IF EXISTS "Allow users to update/delete their own avatars" ON storage.objects;
CREATE POLICY "Allow users to update/delete their own avatars"
    ON storage.objects FOR ALL
    USING (bucket_id = 'avatars' AND auth.uid()::text = (storage.foldername(name))[1]);
