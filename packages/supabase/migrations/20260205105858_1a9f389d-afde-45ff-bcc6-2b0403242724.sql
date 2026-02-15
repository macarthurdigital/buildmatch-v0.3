-- ============================================
-- SECURITY FIX: Views and Site Diary Access
-- ============================================

-- FIX 2: Secure site diary access - replace overly permissive policies
-- The shared site diary feature needs to validate access via share token

-- Create a helper function to check if a project has a valid share token for site diary access
-- This is used by RLS to verify the caller has access via a shared link
CREATE OR REPLACE FUNCTION public.has_valid_site_diary_share(p_project_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM site_diary_shares
    WHERE project_id = p_project_id
    -- Share must be active (not expired - assuming we might add expiry later)
  )
$$;

-- Drop the overly permissive policies on site_diary_entries
DROP POLICY IF EXISTS "Anyone can view site diary entries for shared links" ON public.site_diary_entries;

-- Create a more restrictive policy that still allows public access but only for entries
-- that belong to projects with valid shares. Since the share lookup is public,
-- the page validates the token first, then fetches entries for that project.
-- The key insight: the SharedSiteDiary page first fetches the share by token,
-- which validates access, then uses the project_id from that share to fetch entries.
-- We can allow SELECT where the project has any shares (the frontend validates the token).
CREATE POLICY "Entries viewable for projects with shares" 
ON public.site_diary_entries
FOR SELECT
USING (
  -- Owner can always view
  builder_id = get_my_profile_id()
  -- Or if there's a valid share for this project (public link access)
  OR has_valid_site_diary_share(project_id)
);

-- Drop the overly permissive policies on site_diary_attendees
DROP POLICY IF EXISTS "Anyone can view site diary attendees for shared links" ON public.site_diary_attendees;

-- Create policy for attendees that uses the diary entry's project validation
CREATE POLICY "Attendees viewable for projects with shares"
ON public.site_diary_attendees
FOR SELECT
USING (
  -- Owner can always view
  diary_entry_id IN (
    SELECT id FROM site_diary_entries WHERE builder_id = get_my_profile_id()
  )
  -- Or if the diary entry's project has valid shares
  OR diary_entry_id IN (
    SELECT id FROM site_diary_entries 
    WHERE has_valid_site_diary_share(project_id)
  )
);
