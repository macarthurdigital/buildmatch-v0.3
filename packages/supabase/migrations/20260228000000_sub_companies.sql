-- Stage 7: Sub Companies – tables, RLS, triggers, helper functions only (no business-logic RPCs)

-- ============================================================
-- 1. sub_companies
-- ============================================================
CREATE TABLE public.sub_companies (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  name TEXT NOT NULL,
  owner_profile_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.sub_companies ENABLE ROW LEVEL SECURITY;

CREATE TRIGGER update_sub_companies_updated_at
  BEFORE UPDATE ON public.sub_companies
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE INDEX idx_sub_companies_owner_profile_id ON public.sub_companies(owner_profile_id);

-- ============================================================
-- 2. sub_company_memberships
-- ============================================================
CREATE TABLE public.sub_company_memberships (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  company_id UUID NOT NULL REFERENCES public.sub_companies(id) ON DELETE CASCADE,
  profile_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  role TEXT NOT NULL DEFAULT 'foreman' CHECK (role IN ('admin', 'foreman', 'other')),
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'active', 'revoked')),
  permissions JSONB DEFAULT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.sub_company_memberships ENABLE ROW LEVEL SECURITY;

CREATE TRIGGER update_sub_company_memberships_updated_at
  BEFORE UPDATE ON public.sub_company_memberships
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE INDEX idx_sub_company_memberships_company_id ON public.sub_company_memberships(company_id);
CREATE INDEX idx_sub_company_memberships_profile_id ON public.sub_company_memberships(profile_id);
CREATE INDEX idx_sub_company_memberships_status ON public.sub_company_memberships(status);

-- ============================================================
-- 3. sub_company_invites
-- ============================================================
CREATE TABLE public.sub_company_invites (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  company_id UUID NOT NULL REFERENCES public.sub_companies(id) ON DELETE CASCADE,
  invited_email TEXT NOT NULL,
  invite_code TEXT NOT NULL,
  claim_token UUID DEFAULT gen_random_uuid(),
  role TEXT NOT NULL DEFAULT 'foreman' CHECK (role IN ('admin', 'foreman', 'other')),
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'accepted', 'revoked', 'expired')),
  created_by_profile_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  accepted_at TIMESTAMPTZ,
  accepted_by_profile_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  revoked_at TIMESTAMPTZ,
  revoked_by_profile_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  expires_at TIMESTAMPTZ NOT NULL DEFAULT (now() + interval '30 days'),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.sub_company_invites ENABLE ROW LEVEL SECURITY;

CREATE INDEX idx_sub_company_invites_company_id ON public.sub_company_invites(company_id);
CREATE INDEX idx_sub_company_invites_invite_code ON public.sub_company_invites(invite_code);
CREATE INDEX idx_sub_company_invites_claim_token ON public.sub_company_invites(claim_token);
CREATE INDEX idx_sub_company_invites_status ON public.sub_company_invites(status);

-- ============================================================
-- 4. sub_company_job_assignments
-- ============================================================
CREATE TABLE public.sub_company_job_assignments (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  membership_id UUID NOT NULL REFERENCES public.sub_company_memberships(id) ON DELETE CASCADE,
  job_id UUID NOT NULL REFERENCES public.jobs(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.sub_company_job_assignments ENABLE ROW LEVEL SECURITY;

CREATE INDEX idx_sub_company_job_assignments_membership_id ON public.sub_company_job_assignments(membership_id);
CREATE INDEX idx_sub_company_job_assignments_job_id ON public.sub_company_job_assignments(job_id);

-- ============================================================
-- 5. sub_company_external_job_assignments
-- ============================================================
CREATE TABLE public.sub_company_external_job_assignments (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  membership_id UUID NOT NULL REFERENCES public.sub_company_memberships(id) ON DELETE CASCADE,
  external_job_id UUID NOT NULL REFERENCES public.external_jobs(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(membership_id, external_job_id)
);

ALTER TABLE public.sub_company_external_job_assignments ENABLE ROW LEVEL SECURITY;

CREATE INDEX idx_sub_company_external_job_assignments_membership_id ON public.sub_company_external_job_assignments(membership_id);
CREATE INDEX idx_sub_company_external_job_assignments_external_job_id ON public.sub_company_external_job_assignments(external_job_id);

-- ============================================================
-- Helper functions (for RLS only)
-- ============================================================
CREATE OR REPLACE FUNCTION public.get_my_sub_company_id()
RETURNS uuid
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path TO 'public'
AS $$
  SELECT m.company_id
  FROM public.sub_company_memberships m
  WHERE m.profile_id = public.get_my_profile_id()
    AND m.status = 'active'
  ORDER BY (m.role = 'admin') DESC, m.created_at ASC
  LIMIT 1;
$$;

CREATE OR REPLACE FUNCTION public.is_sub_company_admin(p_company_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path TO 'public'
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.sub_company_memberships m
    WHERE m.company_id = p_company_id
      AND m.profile_id = public.get_my_profile_id()
      AND m.status = 'active'
      AND m.role = 'admin'
  );
$$;

-- ============================================================
-- RLS policies
-- ============================================================

-- sub_companies: members can view their company
CREATE POLICY "Members can view their company" ON public.sub_companies
  FOR SELECT USING (
    id IN (
      SELECT company_id FROM public.sub_company_memberships
      WHERE profile_id = public.get_my_profile_id() AND status IN ('pending', 'active')
    )
  );

-- sub_company_memberships: members can view fellow members
CREATE POLICY "Members can view company members" ON public.sub_company_memberships
  FOR SELECT USING (
    company_id IN (
      SELECT company_id FROM public.sub_company_memberships
      WHERE profile_id = public.get_my_profile_id() AND status IN ('pending', 'active')
    )
  );

-- Admins can update memberships
CREATE POLICY "Admins can update memberships" ON public.sub_company_memberships
  FOR UPDATE USING (public.is_sub_company_admin(company_id))
  WITH CHECK (public.is_sub_company_admin(company_id));

-- sub_company_invites: admins can view and update
CREATE POLICY "Admins can view invites" ON public.sub_company_invites
  FOR SELECT USING (public.is_sub_company_admin(company_id));

CREATE POLICY "Admins can update invites" ON public.sub_company_invites
  FOR UPDATE USING (public.is_sub_company_admin(company_id))
  WITH CHECK (public.is_sub_company_admin(company_id));

-- sub_company_job_assignments: members can view, admins can insert/delete
CREATE POLICY "Members can view job assignments" ON public.sub_company_job_assignments
  FOR SELECT USING (
    membership_id IN (
      SELECT m.id FROM public.sub_company_memberships m
      WHERE m.company_id IN (
        SELECT company_id FROM public.sub_company_memberships
        WHERE profile_id = public.get_my_profile_id() AND status = 'active'
      )
    )
  );

CREATE POLICY "Admins can insert job assignments" ON public.sub_company_job_assignments
  FOR INSERT WITH CHECK (
    membership_id IN (
      SELECT m.id FROM public.sub_company_memberships m
      WHERE public.is_sub_company_admin(m.company_id)
    )
  );

CREATE POLICY "Admins can delete job assignments" ON public.sub_company_job_assignments
  FOR DELETE USING (
    membership_id IN (
      SELECT m.id FROM public.sub_company_memberships m
      WHERE public.is_sub_company_admin(m.company_id)
    )
  );

-- sub_company_external_job_assignments: admins manage, members read own
CREATE POLICY "Sub company admins can manage external job assignments" ON public.sub_company_external_job_assignments
  FOR ALL USING (
    EXISTS (
      SELECT 1 FROM public.sub_company_memberships m
      WHERE m.id = sub_company_external_job_assignments.membership_id
        AND public.is_sub_company_admin(m.company_id)
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.sub_company_memberships m
      WHERE m.id = sub_company_external_job_assignments.membership_id
        AND public.is_sub_company_admin(m.company_id)
    )
  );

CREATE POLICY "Members can read own external job assignments" ON public.sub_company_external_job_assignments
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.sub_company_memberships m
      WHERE m.id = sub_company_external_job_assignments.membership_id
        AND m.profile_id = public.get_my_profile_id()
    )
  );

-- Platform admins can manage all sub company tables
CREATE POLICY "Platform admins can manage sub_companies" ON public.sub_companies
  FOR ALL USING (public.has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Platform admins can manage sub_company_memberships" ON public.sub_company_memberships
  FOR ALL USING (public.has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Platform admins can manage sub_company_invites" ON public.sub_company_invites
  FOR ALL USING (public.has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Platform admins can manage sub_company_job_assignments" ON public.sub_company_job_assignments
  FOR ALL USING (public.has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Platform admins can manage sub_company_external_job_assignments" ON public.sub_company_external_job_assignments
  FOR ALL USING (public.has_role(auth.uid(), 'admin'::app_role));
