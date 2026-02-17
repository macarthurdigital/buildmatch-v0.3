
-- ============================================================
-- 1. CREATE ALL TABLES FIRST
-- ============================================================

-- Tenders
CREATE TABLE public.tenders (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  builder_id UUID NOT NULL REFERENCES public.profiles(id),
  project_id UUID REFERENCES public.builder_projects(id),
  title TEXT NOT NULL,
  description TEXT,
  trade_types trade_type[] DEFAULT '{}',
  is_multi_trade BOOLEAN NOT NULL DEFAULT false,
  plans TEXT[] DEFAULT '{}',
  schedules TEXT[] DEFAULT '{}',
  status TEXT NOT NULL DEFAULT 'open',
  deadline DATE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Tender responses
CREATE TABLE public.tender_responses (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  tender_id UUID NOT NULL REFERENCES public.tenders(id) ON DELETE CASCADE,
  subcontractor_id UUID NOT NULL REFERENCES public.profiles(id),
  rough_estimate NUMERIC,
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(tender_id, subcontractor_id)
);

-- Shareable invites (for jobs AND tenders)
CREATE TABLE public.shareable_invites (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  invite_type TEXT NOT NULL CHECK (invite_type IN ('job', 'tender')),
  job_id UUID REFERENCES public.jobs(id),
  tender_id UUID REFERENCES public.tenders(id),
  invite_token TEXT NOT NULL UNIQUE DEFAULT replace(gen_random_uuid()::text, '-', ''),
  created_by UUID NOT NULL REFERENCES public.profiles(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  expires_at TIMESTAMPTZ,
  CONSTRAINT valid_invite_target CHECK (
    (invite_type = 'job' AND job_id IS NOT NULL AND tender_id IS NULL)
    OR (invite_type = 'tender' AND tender_id IS NOT NULL AND job_id IS NULL)
  )
);

-- Shareable invite claims
CREATE TABLE public.shareable_invite_claims (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  invite_id UUID NOT NULL REFERENCES public.shareable_invites(id) ON DELETE CASCADE,
  profile_id UUID NOT NULL REFERENCES public.profiles(id),
  claimed_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(invite_id, profile_id)
);

-- ============================================================
-- 2. ENABLE RLS ON ALL TABLES
-- ============================================================
ALTER TABLE public.tenders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tender_responses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.shareable_invites ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.shareable_invite_claims ENABLE ROW LEVEL SECURITY;

-- ============================================================
-- 3. POLICIES (all tables exist now)
-- ============================================================

-- Tenders: builders manage own
CREATE POLICY "Builders can manage own tenders"
  ON public.tenders FOR ALL
  USING (builder_id = get_my_profile_id())
  WITH CHECK (builder_id = get_my_profile_id());

-- Tenders: invited subs can view
CREATE POLICY "Invited subs can view tenders"
  ON public.tenders FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM shareable_invite_claims sic
      JOIN shareable_invites si ON si.id = sic.invite_id
      WHERE si.tender_id = tenders.id
        AND sic.profile_id = get_my_profile_id()
    )
  );

-- Tenders: subs who responded can keep viewing
CREATE POLICY "Responding subs can view tenders"
  ON public.tenders FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM tender_responses tr
      WHERE tr.tender_id = tenders.id
        AND tr.subcontractor_id = get_my_profile_id()
    )
  );

-- Tender responses: subs manage own
CREATE POLICY "Subs can manage own tender responses"
  ON public.tender_responses FOR ALL
  USING (subcontractor_id = get_my_profile_id())
  WITH CHECK (subcontractor_id = get_my_profile_id());

-- Tender responses: builders view on own tenders
CREATE POLICY "Builders can view responses to own tenders"
  ON public.tender_responses FOR SELECT
  USING (
    tender_id IN (
      SELECT id FROM tenders WHERE builder_id = get_my_profile_id()
    )
  );

-- Shareable invites: builders manage own
CREATE POLICY "Builders can manage own shareable invites"
  ON public.shareable_invites FOR ALL
  USING (created_by = get_my_profile_id())
  WITH CHECK (created_by = get_my_profile_id());

-- Shareable invites: any authenticated user can look up by token
CREATE POLICY "Authenticated users can view invites by token"
  ON public.shareable_invites FOR SELECT
  USING (auth.uid() IS NOT NULL);

-- Claims: users can claim
CREATE POLICY "Users can claim invites"
  ON public.shareable_invite_claims FOR INSERT
  WITH CHECK (profile_id = get_my_profile_id());

-- Claims: users can view own
CREATE POLICY "Users can view own claims"
  ON public.shareable_invite_claims FOR SELECT
  USING (profile_id = get_my_profile_id());

-- Claims: builders can view claims on their invites
CREATE POLICY "Builders can view claims on their invites"
  ON public.shareable_invite_claims FOR SELECT
  USING (
    invite_id IN (
      SELECT id FROM shareable_invites WHERE created_by = get_my_profile_id()
    )
  );

-- ============================================================
-- 4. TRIGGERS
-- ============================================================
CREATE TRIGGER update_tenders_updated_at
  BEFORE UPDATE ON public.tenders
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_tender_responses_updated_at
  BEFORE UPDATE ON public.tender_responses
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
