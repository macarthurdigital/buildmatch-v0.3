-- Private subcontractor site diary for BuildMatch jobs.
-- Builders cannot read these entries. Access is limited to:
-- 1. The accepted subcontractor on the job
-- 2. Active sub-company members assigned to the job, when they belong
--    to the same company as the accepted subcontractor

CREATE OR REPLACE FUNCTION public.get_accepted_subcontractor_for_job(
  p_job_id UUID
)
RETURNS UUID
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT b.subcontractor_id
  FROM public.bids b
  WHERE b.job_id = p_job_id
    AND b.status = 'accepted'
  ORDER BY b.created_at DESC
  LIMIT 1
$$;

CREATE OR REPLACE FUNCTION public.can_access_sub_site_diary_job(
  p_job_id UUID
)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  WITH owner_profile AS (
    SELECT public.get_accepted_subcontractor_for_job(p_job_id) AS profile_id
  ),
  my_memberships AS (
    SELECT m.id, m.company_id
    FROM public.sub_company_memberships m
    WHERE m.profile_id = public.get_my_profile_id()
      AND m.status = 'active'
  ),
  owner_memberships AS (
    SELECT m.company_id
    FROM public.sub_company_memberships m
    JOIN owner_profile o ON o.profile_id = m.profile_id
    WHERE m.status = 'active'
  )
  SELECT EXISTS (
    SELECT 1
    FROM owner_profile o
    WHERE o.profile_id = public.get_my_profile_id()
  )
  OR EXISTS (
    SELECT 1
    FROM my_memberships mm
    JOIN owner_memberships om ON om.company_id = mm.company_id
    JOIN public.sub_company_job_assignments ja ON ja.membership_id = mm.id
    WHERE ja.job_id = p_job_id
  )
$$;

CREATE OR REPLACE FUNCTION public.can_manage_sub_site_diary_entry(
  p_job_id UUID,
  p_subcontractor_id UUID
)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  WITH owner_profile AS (
    SELECT public.get_accepted_subcontractor_for_job(p_job_id) AS profile_id
  ),
  my_memberships AS (
    SELECT m.id, m.company_id
    FROM public.sub_company_memberships m
    WHERE m.profile_id = public.get_my_profile_id()
      AND m.status = 'active'
  ),
  owner_memberships AS (
    SELECT m.company_id
    FROM public.sub_company_memberships m
    JOIN owner_profile o ON o.profile_id = m.profile_id
    WHERE m.status = 'active'
  )
  SELECT EXISTS (
    SELECT 1
    FROM owner_profile o
    WHERE o.profile_id = p_subcontractor_id
      AND o.profile_id IS NOT NULL
      AND o.profile_id = public.get_my_profile_id()
  )
  OR EXISTS (
    SELECT 1
    FROM owner_profile o
    JOIN my_memberships mm ON TRUE
    JOIN owner_memberships om ON om.company_id = mm.company_id
    JOIN public.sub_company_job_assignments ja ON ja.membership_id = mm.id
    WHERE o.profile_id = p_subcontractor_id
      AND ja.job_id = p_job_id
  )
$$;

CREATE TABLE public.sub_site_diary_entries (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  subcontractor_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  job_id UUID NOT NULL REFERENCES public.jobs(id) ON DELETE CASCADE,
  entry_date DATE NOT NULL,
  weather_conditions TEXT,
  notes TEXT,
  photos TEXT[] NOT NULL DEFAULT '{}',
  created_by_profile_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(subcontractor_id, job_id, entry_date)
);

CREATE TABLE public.sub_site_diary_attendees (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  diary_entry_id UUID NOT NULL REFERENCES public.sub_site_diary_entries(id) ON DELETE CASCADE,
  subcontractor_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  name TEXT,
  company TEXT,
  trade TEXT,
  notes TEXT,
  arrival_time TIME,
  departure_time TIME,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CHECK (subcontractor_id IS NOT NULL OR name IS NOT NULL)
);

ALTER TABLE public.sub_site_diary_entries ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.sub_site_diary_attendees ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Subcontractor diary viewers can read entries"
ON public.sub_site_diary_entries
FOR SELECT
USING (public.can_access_sub_site_diary_job(job_id));

CREATE POLICY "Subcontractor diary viewers can create entries"
ON public.sub_site_diary_entries
FOR INSERT
WITH CHECK (
  created_by_profile_id = public.get_my_profile_id()
  AND public.can_manage_sub_site_diary_entry(job_id, subcontractor_id)
);

CREATE POLICY "Subcontractor diary viewers can update entries"
ON public.sub_site_diary_entries
FOR UPDATE
USING (public.can_access_sub_site_diary_job(job_id))
WITH CHECK (public.can_manage_sub_site_diary_entry(job_id, subcontractor_id));

CREATE POLICY "Subcontractor diary viewers can delete entries"
ON public.sub_site_diary_entries
FOR DELETE
USING (public.can_access_sub_site_diary_job(job_id));

CREATE POLICY "Subcontractor diary viewers can read attendees"
ON public.sub_site_diary_attendees
FOR SELECT
USING (
  EXISTS (
    SELECT 1
    FROM public.sub_site_diary_entries e
    WHERE e.id = diary_entry_id
      AND public.can_access_sub_site_diary_job(e.job_id)
  )
);

CREATE POLICY "Subcontractor diary viewers can create attendees"
ON public.sub_site_diary_attendees
FOR INSERT
WITH CHECK (
  EXISTS (
    SELECT 1
    FROM public.sub_site_diary_entries e
    WHERE e.id = diary_entry_id
      AND public.can_manage_sub_site_diary_entry(e.job_id, e.subcontractor_id)
  )
);

CREATE POLICY "Subcontractor diary viewers can update attendees"
ON public.sub_site_diary_attendees
FOR UPDATE
USING (
  EXISTS (
    SELECT 1
    FROM public.sub_site_diary_entries e
    WHERE e.id = diary_entry_id
      AND public.can_access_sub_site_diary_job(e.job_id)
  )
)
WITH CHECK (
  EXISTS (
    SELECT 1
    FROM public.sub_site_diary_entries e
    WHERE e.id = diary_entry_id
      AND public.can_manage_sub_site_diary_entry(e.job_id, e.subcontractor_id)
  )
);

CREATE POLICY "Subcontractor diary viewers can delete attendees"
ON public.sub_site_diary_attendees
FOR DELETE
USING (
  EXISTS (
    SELECT 1
    FROM public.sub_site_diary_entries e
    WHERE e.id = diary_entry_id
      AND public.can_access_sub_site_diary_job(e.job_id)
  )
);

CREATE INDEX idx_sub_site_diary_entries_job_id
  ON public.sub_site_diary_entries(job_id);

CREATE INDEX idx_sub_site_diary_entries_subcontractor_date
  ON public.sub_site_diary_entries(subcontractor_id, entry_date DESC);

CREATE INDEX idx_sub_site_diary_entries_job_date
  ON public.sub_site_diary_entries(job_id, entry_date DESC);

CREATE INDEX idx_sub_site_diary_attendees_diary_entry_id
  ON public.sub_site_diary_attendees(diary_entry_id);

CREATE TRIGGER update_sub_site_diary_entries_updated_at
  BEFORE UPDATE ON public.sub_site_diary_entries
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_sub_site_diary_attendees_updated_at
  BEFORE UPDATE ON public.sub_site_diary_attendees
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
