-- ============================================================================
-- HumanoidReqSpecApp Security & RBAC Migration
-- Run this script in Supabase Dashboard -> SQL Editor AFTER UAT Round 2
-- ============================================================================

-- 1. Helper: Check whether auth.uid() shares at least one project with target_user_id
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

-- Tighten profiles SELECT policy so authenticated users cannot dump all emails
DROP POLICY IF EXISTS "Allow public read access to profiles" ON public.profiles;
DROP POLICY IF EXISTS "Read profiles" ON public.profiles;
CREATE POLICY "Read profiles"
    ON public.profiles FOR SELECT
    USING (auth.role() = 'authenticated' AND public.shares_project_with(id));

-- Privacy-preserving profile search RPC (returns at most 8 matches)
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

-- Exact-email resolution RPC for adding members to project_members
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

-- Username -> Email lookup for login (safe minimal projection)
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

-- Boolean duplicate-email check for registration (avoids exposing profile IDs)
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


-- 2. Projects UPDATE: Leader-only at table level + narrow Member-safe field RPCs
DROP POLICY IF EXISTS "Update projects" ON public.projects;
CREATE POLICY "Update projects"
    ON public.projects FOR UPDATE
    USING (
        auth.role() = 'authenticated' AND (
            created_by = auth.uid() OR
            project_id IN (
                SELECT project_id FROM public.project_members
                WHERE user_id = auth.uid() AND role = 'Leader'
            )
        )
    );

-- Narrow RPCs so Members can still Sign & Stamp / sync revision doc_version without opening full project edits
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


-- 3. Document Sections: Track section creator & default status; allow delete only by Leader or creator of non-default section
ALTER TABLE public.document_sections
    ADD COLUMN IF NOT EXISTS created_by uuid REFERENCES public.profiles(id) DEFAULT auth.uid(),
    ADD COLUMN IF NOT EXISTS is_default boolean NOT NULL DEFAULT false;

-- Backfill existing predefined template sections as default
UPDATE public.document_sections
SET is_default = true
WHERE is_default = false
  AND (
    section_id IN (
      '3.1','3.2','3.3','3.4','3.5','3.6','3.6.1','3.6.2','3.6.3','3.6.4',
      '3.7','3.7.1','3.7.2','3.7.3','3.7.4','3.7.5','3.7.6','3.8','3.8.1','3.8.2','3.9',
      '4.1','4.2','4.2.1','4.2.2','4.2.3','4.2.4','4.2.5','4.3',
      '4.4','4.4.1','4.4.2','4.4.3','4.4.4','4.4.5','4.4.6',
      '5.1','5.2','5.3','5.4','5.4.1','5.4.2','5.4.3','5.5','5.5.1','5.5.2','5.5.2.1','5.5.2.2',
      '5.5.3','5.5.3.1','5.5.3.2','5.5.3.3','5.5.3.4','5.5.4','5.5.5','5.5.5.1','5.5.5.2',
      '5.5.6','5.5.6.1','5.5.6.2','5.5.6.3','5.5.6.4','5.5.6.5',
      '5.5.7','5.5.8','5.5.9','5.5.10','5.5.11','5.5.11.1','5.5.11.2','5.5.11.3','5.5.11.4',
      '5.5.12','5.5.13','5.5.14','5.5.15','5.5.16','5.5.17','5.6',
      '6.1','6.2','6.3','6.4','6.4.1','6.4.2','6.4.3','6.4.4','6.4.5','6.4.6','6.4.7','6.4.8','6.4.9',
      '6.5','6.6','6.7','6.8','6.9','6.10','6.10.1','6.10.2','6.10.3','6.10.4','6.10.5','6.10.6','6.10.7','6.10.8'
    )
    OR title IN (
      'BusinessRS overview','StakeholderRS overview','SystemRS Overview','SoftwareRS Overview'
    )
  );

DROP POLICY IF EXISTS "Write document sections" ON public.document_sections;
DROP POLICY IF EXISTS "Insert document sections" ON public.document_sections;
DROP POLICY IF EXISTS "Update document sections" ON public.document_sections;
DROP POLICY IF EXISTS "Delete document sections" ON public.document_sections;

CREATE POLICY "Insert document sections"
    ON public.document_sections FOR INSERT
    WITH CHECK (public.is_project_member(project_id));

CREATE POLICY "Update document sections"
    ON public.document_sections FOR UPDATE
    USING (public.is_project_member(project_id))
    WITH CHECK (public.is_project_member(project_id));

CREATE POLICY "Delete document sections"
    ON public.document_sections FOR DELETE
    USING (
        auth.role() = 'authenticated' AND (
            project_id IN (SELECT project_id FROM public.projects WHERE created_by = auth.uid())
            OR project_id IN (
                SELECT project_id FROM public.project_members
                WHERE user_id = auth.uid() AND role = 'Leader'
            )
            OR (is_default = false AND created_by = auth.uid())
        )
    );


-- 4. Feedback: Limit SELECT reads strictly to user's own rows
DROP POLICY IF EXISTS "Allow authenticated users to read feedback" ON public.feedback;
DROP POLICY IF EXISTS "Read own feedback" ON public.feedback;
CREATE POLICY "Read own feedback"
    ON public.feedback FOR SELECT
    USING (auth.uid() = user_id);
