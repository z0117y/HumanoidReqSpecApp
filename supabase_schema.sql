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

-- Helper: Check whether auth.uid() shares at least one project with target_user_id
CREATE OR REPLACE FUNCTION public.shares_project_with(target_user_id uuid)
RETURNS boolean
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT auth.uid() = target_user_id
  OR EXISTS (
    SELECT 1
    FROM public.project_members pm1
    JOIN public.project_members pm2 ON pm1.project_id = pm2.project_id
    WHERE pm1.user_id = auth.uid()
      AND pm2.user_id = target_user_id
  )
  OR EXISTS (
    SELECT 1
    FROM public.projects p
    LEFT JOIN public.project_members pm ON pm.project_id = p.project_id
    WHERE (p.created_by = auth.uid() AND pm.user_id = target_user_id)
       OR (p.created_by = target_user_id AND pm.user_id = auth.uid())
  );
$$;

-- Profiles Policies
DROP POLICY IF EXISTS "Allow public read access to profiles" ON public.profiles;
DROP POLICY IF EXISTS "Read profiles" ON public.profiles;
CREATE POLICY "Read profiles" 
    ON public.profiles FOR SELECT 
    USING (auth.role() = 'authenticated' AND public.shares_project_with(id));

-- Privacy-preserving profile search RPC (at most 8 matches)
CREATE OR REPLACE FUNCTION public.search_profiles(search_term text)
RETURNS TABLE(id uuid, username text, email text)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  cleaned text := trim(coalesce(search_term, ''));
  escaped text;
BEGIN
  IF auth.uid() IS NULL OR length(cleaned) < 2 THEN
    RETURN;
  END IF;

  escaped := replace(replace(replace(cleaned, '\', '\\'), '%', '\%'), '_', '\_');

  RETURN QUERY
  SELECT p.id, p.username, p.email
  FROM public.profiles p
  WHERE p.email ILIKE ('%' || escaped || '%') ESCAPE '\'
     OR coalesce(p.username, '') ILIKE ('%' || escaped || '%') ESCAPE '\'
  ORDER BY
    CASE
      WHEN lower(p.email) = lower(cleaned) OR lower(coalesce(p.username, '')) = lower(cleaned) THEN 0
      WHEN lower(p.email) LIKE lower(escaped) || '%' ESCAPE '\' OR lower(coalesce(p.username, '')) LIKE lower(escaped) || '%' ESCAPE '\' THEN 1
      ELSE 2
    END,
    p.email
  LIMIT 8;
END;
$$;

REVOKE ALL ON FUNCTION public.search_profiles(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.search_profiles(text) TO authenticated;

CREATE OR REPLACE FUNCTION public.resolve_profile_ids_by_emails(emails text[])
RETURNS TABLE(id uuid, email text)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF auth.uid() IS NULL OR emails IS NULL OR array_length(emails, 1) IS NULL THEN
    RETURN;
  END IF;

  RETURN QUERY
  SELECT p.id, p.email
  FROM public.profiles p
  WHERE lower(p.email) = ANY (
    SELECT lower(trim(e)) FROM unnest(emails) AS e WHERE trim(e) <> ''
  );
END;
$$;

REVOKE ALL ON FUNCTION public.resolve_profile_ids_by_emails(text[]) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.resolve_profile_ids_by_emails(text[]) TO authenticated;

CREATE OR REPLACE FUNCTION public.get_email_by_username(uname text)
RETURNS text
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT email
  FROM public.profiles
  WHERE lower(username) = lower(trim(coalesce(uname, '')))
  LIMIT 1;
$$;

REVOKE ALL ON FUNCTION public.get_email_by_username(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_email_by_username(text) TO anon, authenticated;

CREATE OR REPLACE FUNCTION public.check_email_exists(target_email text)
RETURNS boolean
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.profiles
    WHERE lower(email) = lower(trim(coalesce(target_email, '')))
  );
$$;

REVOKE ALL ON FUNCTION public.check_email_exists(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.check_email_exists(text) TO anon, authenticated;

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
            project_id IN (SELECT project_id FROM public.project_members WHERE user_id = auth.uid() AND role = 'Leader')
        )
    );

CREATE OR REPLACE FUNCTION public.update_project_approvers(p_project_id uuid, p_approvers text)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF auth.uid() IS NULL OR NOT public.is_project_member(p_project_id) THEN
    RAISE EXCEPTION 'Permission denied';
  END IF;
  UPDATE public.projects SET approvers = p_approvers WHERE project_id = p_project_id;
END;
$$;

REVOKE ALL ON FUNCTION public.update_project_approvers(uuid, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.update_project_approvers(uuid, text) TO authenticated;

CREATE OR REPLACE FUNCTION public.update_project_doc_version(p_project_id uuid, p_doc_version text)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF auth.uid() IS NULL OR NOT public.is_project_member(p_project_id) THEN
    RAISE EXCEPTION 'Permission denied';
  END IF;
  UPDATE public.projects SET doc_version = p_doc_version WHERE project_id = p_project_id;
END;
$$;

REVOKE ALL ON FUNCTION public.update_project_doc_version(uuid, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.update_project_doc_version(uuid, text) TO authenticated;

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
    created_by uuid REFERENCES public.profiles(id) DEFAULT auth.uid(),
    is_default boolean NOT NULL DEFAULT false,
    created_at timestamptz DEFAULT now(),
    UNIQUE(project_id, section_type, section_id)
);

ALTER TABLE public.document_sections ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Read document sections" ON public.document_sections;
CREATE POLICY "Read document sections" 
    ON public.document_sections FOR SELECT 
    USING (public.is_project_member(project_id));

DROP POLICY IF EXISTS "Write document sections" ON public.document_sections;
DROP POLICY IF EXISTS "Insert document sections" ON public.document_sections;
CREATE POLICY "Insert document sections"
    ON public.document_sections FOR INSERT
    WITH CHECK (public.is_project_member(project_id));

DROP POLICY IF EXISTS "Update document sections" ON public.document_sections;
CREATE POLICY "Update document sections"
    ON public.document_sections FOR UPDATE
    USING (public.is_project_member(project_id))
    WITH CHECK (public.is_project_member(project_id));

DROP POLICY IF EXISTS "Delete document sections" ON public.document_sections;
CREATE POLICY "Delete document sections"
    ON public.document_sections FOR DELETE
    USING (
        auth.role() = 'authenticated' AND (
            project_id IN (SELECT project_id FROM public.projects WHERE created_by = auth.uid())
            OR project_id IN (SELECT project_id FROM public.project_members WHERE user_id = auth.uid() AND role = 'Leader')
            OR (is_default = false AND created_by = auth.uid())
        )
    );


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
DROP POLICY IF EXISTS "Read own feedback" ON public.feedback;
CREATE POLICY "Read own feedback" 
    ON public.feedback FOR SELECT 
    USING (auth.uid() = user_id);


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
