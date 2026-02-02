-- Umbrella builder accounts Step 1 (retry): create schema + functions + RLS policies

-- 1) Enum types
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'builder_company_role') THEN
    CREATE TYPE public.builder_company_role AS ENUM ('admin', 'site_manager');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'builder_company_membership_status') THEN
    CREATE TYPE public.builder_company_membership_status AS ENUM ('pending', 'active', 'revoked');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'builder_company_invite_status') THEN
    CREATE TYPE public.builder_company_invite_status AS ENUM ('pending', 'accepted', 'revoked', 'expired');
  END IF;
END $$;

-- 2) Tables
DO $$ BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.tables
    WHERE table_schema='public' AND table_name='builder_companies'
  ) THEN
    CREATE TABLE public.builder_companies (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      name text NOT NULL,
      owner_profile_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
      created_at timestamptz NOT NULL DEFAULT now(),
      updated_at timestamptz NOT NULL DEFAULT now()
    );
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.tables
    WHERE table_schema='public' AND table_name='builder_company_memberships'
  ) THEN
    CREATE TABLE public.builder_company_memberships (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      company_id uuid NOT NULL REFERENCES public.builder_companies(id) ON DELETE CASCADE,
      profile_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
      role public.builder_company_role NOT NULL DEFAULT 'site_manager',
      status public.builder_company_membership_status NOT NULL DEFAULT 'pending',
      created_at timestamptz NOT NULL DEFAULT now(),
      updated_at timestamptz NOT NULL DEFAULT now(),
      UNIQUE(company_id, profile_id)
    );
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.tables
    WHERE table_schema='public' AND table_name='builder_company_invites'
  ) THEN
    CREATE TABLE public.builder_company_invites (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      company_id uuid NOT NULL REFERENCES public.builder_companies(id) ON DELETE CASCADE,
      invited_email text NOT NULL,
      invite_code text NOT NULL,
      role public.builder_company_role NOT NULL DEFAULT 'site_manager',
      created_by_profile_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
      status public.builder_company_invite_status NOT NULL DEFAULT 'pending',
      created_at timestamptz NOT NULL DEFAULT now(),
      expires_at timestamptz NOT NULL DEFAULT (now() + interval '14 days'),
      accepted_at timestamptz NULL,
      accepted_by_profile_id uuid NULL REFERENCES public.profiles(id) ON DELETE SET NULL,
      revoked_at timestamptz NULL,
      revoked_by_profile_id uuid NULL REFERENCES public.profiles(id) ON DELETE SET NULL,
      UNIQUE(invite_code)
    );
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_builder_company_memberships_profile_id ON public.builder_company_memberships(profile_id);
CREATE INDEX IF NOT EXISTS idx_builder_company_memberships_company_id ON public.builder_company_memberships(company_id);
CREATE INDEX IF NOT EXISTS idx_builder_company_invites_company_id ON public.builder_company_invites(company_id);
CREATE INDEX IF NOT EXISTS idx_builder_company_invites_status ON public.builder_company_invites(status);

-- 3) updated_at triggers
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_builder_companies_updated_at ON public.builder_companies;
CREATE TRIGGER trg_builder_companies_updated_at
BEFORE UPDATE ON public.builder_companies
FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_builder_company_memberships_updated_at ON public.builder_company_memberships;
CREATE TRIGGER trg_builder_company_memberships_updated_at
BEFORE UPDATE ON public.builder_company_memberships
FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- 4) Helper functions
CREATE OR REPLACE FUNCTION public.is_builder_company_admin(p_company_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.builder_company_memberships m
    WHERE m.company_id = p_company_id
      AND m.profile_id = public.get_my_profile_id()
      AND m.status = 'active'
      AND m.role = 'admin'
  );
$$;

CREATE OR REPLACE FUNCTION public.get_my_builder_company_id()
RETURNS uuid
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path = public
AS $$
  SELECT m.company_id
  FROM public.builder_company_memberships m
  WHERE m.profile_id = public.get_my_profile_id()
    AND m.status = 'active'
  ORDER BY (m.role = 'admin') DESC, m.created_at ASC
  LIMIT 1;
$$;

-- 5) Secure RPCs
CREATE OR REPLACE FUNCTION public.create_builder_company(p_name text)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_profile_id uuid;
  v_company_id uuid;
  v_role user_role;
BEGIN
  v_profile_id := public.get_my_profile_id();
  IF v_profile_id IS NULL THEN
    RAISE EXCEPTION 'Not authenticated';
  END IF;

  SELECT role INTO v_role FROM public.profiles WHERE id = v_profile_id;
  IF v_role IS DISTINCT FROM 'builder' THEN
    RAISE EXCEPTION 'Only builders can create a company';
  END IF;

  IF EXISTS (
    SELECT 1 FROM public.builder_company_memberships m
    WHERE m.profile_id = v_profile_id
      AND m.status IN ('pending','active')
  ) THEN
    RAISE EXCEPTION 'User already belongs to a company';
  END IF;

  INSERT INTO public.builder_companies (name, owner_profile_id)
  VALUES (p_name, v_profile_id)
  RETURNING id INTO v_company_id;

  INSERT INTO public.builder_company_memberships (company_id, profile_id, role, status)
  VALUES (v_company_id, v_profile_id, 'admin', 'active');

  RETURN v_company_id;
END;
$$;

CREATE OR REPLACE FUNCTION public.create_builder_company_invite(p_company_id uuid, p_invited_email text, p_role public.builder_company_role DEFAULT 'site_manager')
RETURNS public.builder_company_invites
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_profile_id uuid;
  v_invite public.builder_company_invites;
  v_code text;
BEGIN
  v_profile_id := public.get_my_profile_id();
  IF v_profile_id IS NULL THEN
    RAISE EXCEPTION 'Not authenticated';
  END IF;

  IF NOT public.is_builder_company_admin(p_company_id) THEN
    RAISE EXCEPTION 'Only company admins can invite';
  END IF;

  v_code := upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 8));

  INSERT INTO public.builder_company_invites (
    company_id, invited_email, invite_code, role, created_by_profile_id
  ) VALUES (
    p_company_id, lower(trim(p_invited_email)), v_code, p_role, v_profile_id
  )
  RETURNING * INTO v_invite;

  RETURN v_invite;
END;
$$;

CREATE OR REPLACE FUNCTION public.accept_builder_company_invite(p_invite_code text)
RETURNS json
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_profile_id uuid;
  v_role user_role;
  v_invite record;
  v_existing_company uuid;
BEGIN
  v_profile_id := public.get_my_profile_id();
  IF v_profile_id IS NULL THEN
    RETURN json_build_object('success', false, 'error', 'Not authenticated');
  END IF;

  SELECT role INTO v_role FROM public.profiles WHERE id = v_profile_id;
  IF v_role IS DISTINCT FROM 'builder' THEN
    RETURN json_build_object('success', false, 'error', 'Only builder accounts can join a builder company');
  END IF;

  SELECT m.company_id INTO v_existing_company
  FROM public.builder_company_memberships m
  WHERE m.profile_id = v_profile_id
    AND m.status IN ('pending','active')
  LIMIT 1;

  IF v_existing_company IS NOT NULL THEN
    RETURN json_build_object('success', false, 'error', 'You already have a company membership');
  END IF;

  SELECT * INTO v_invite
  FROM public.builder_company_invites i
  WHERE i.invite_code = upper(trim(p_invite_code))
  LIMIT 1;

  IF v_invite IS NULL THEN
    RETURN json_build_object('success', false, 'error', 'Invalid invite code');
  END IF;

  IF v_invite.status != 'pending' THEN
    RETURN json_build_object('success', false, 'error', 'Invite is no longer valid');
  END IF;

  IF v_invite.expires_at <= now() THEN
    UPDATE public.builder_company_invites
    SET status = 'expired'
    WHERE id = v_invite.id;

    RETURN json_build_object('success', false, 'error', 'Invite has expired');
  END IF;

  INSERT INTO public.builder_company_memberships (company_id, profile_id, role, status)
  VALUES (v_invite.company_id, v_profile_id, v_invite.role, 'pending');

  UPDATE public.builder_company_invites
  SET status = 'accepted', accepted_at = now(), accepted_by_profile_id = v_profile_id
  WHERE id = v_invite.id;

  RETURN json_build_object('success', true, 'company_id', v_invite.company_id, 'membership_status', 'pending');
END;
$$;

CREATE OR REPLACE FUNCTION public.approve_builder_company_membership(p_membership_id uuid)
RETURNS json
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_membership record;
BEGIN
  SELECT * INTO v_membership
  FROM public.builder_company_memberships
  WHERE id = p_membership_id
  LIMIT 1;

  IF v_membership IS NULL THEN
    RETURN json_build_object('success', false, 'error', 'Membership not found');
  END IF;

  IF NOT public.is_builder_company_admin(v_membership.company_id) THEN
    RETURN json_build_object('success', false, 'error', 'Only company admins can approve');
  END IF;

  UPDATE public.builder_company_memberships
  SET status = 'active'
  WHERE id = p_membership_id
    AND status = 'pending';

  RETURN json_build_object('success', true);
END;
$$;

CREATE OR REPLACE FUNCTION public.revoke_builder_company_membership(p_membership_id uuid)
RETURNS json
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_membership record;
BEGIN
  SELECT * INTO v_membership
  FROM public.builder_company_memberships
  WHERE id = p_membership_id
  LIMIT 1;

  IF v_membership IS NULL THEN
    RETURN json_build_object('success', false, 'error', 'Membership not found');
  END IF;

  IF NOT public.is_builder_company_admin(v_membership.company_id) THEN
    RETURN json_build_object('success', false, 'error', 'Only company admins can revoke');
  END IF;

  IF v_membership.role = 'admin' THEN
    IF (SELECT COUNT(*) FROM public.builder_company_memberships m
        WHERE m.company_id = v_membership.company_id
          AND m.status = 'active'
          AND m.role = 'admin') <= 1 THEN
      RETURN json_build_object('success', false, 'error', 'Cannot revoke the last admin');
    END IF;
  END IF;

  UPDATE public.builder_company_memberships
  SET status = 'revoked'
  WHERE id = p_membership_id
    AND status != 'revoked';

  RETURN json_build_object('success', true);
END;
$$;

-- 6) RLS enable + policies
ALTER TABLE public.builder_companies ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.builder_company_memberships ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.builder_company_invites ENABLE ROW LEVEL SECURITY;

-- Drop policies if exist, then recreate
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_policies WHERE schemaname='public' AND tablename='builder_companies' AND policyname='Company members can view their company') THEN
    EXECUTE 'DROP POLICY "Company members can view their company" ON public.builder_companies';
  END IF;
  IF EXISTS (SELECT 1 FROM pg_policies WHERE schemaname='public' AND tablename='builder_companies' AND policyname='Company admins can update their company') THEN
    EXECUTE 'DROP POLICY "Company admins can update their company" ON public.builder_companies';
  END IF;

  IF EXISTS (SELECT 1 FROM pg_policies WHERE schemaname='public' AND tablename='builder_company_memberships' AND policyname='Members can view company memberships') THEN
    EXECUTE 'DROP POLICY "Members can view company memberships" ON public.builder_company_memberships';
  END IF;
  IF EXISTS (SELECT 1 FROM pg_policies WHERE schemaname='public' AND tablename='builder_company_memberships' AND policyname='Company admins can update memberships') THEN
    EXECUTE 'DROP POLICY "Company admins can update memberships" ON public.builder_company_memberships';
  END IF;

  IF EXISTS (SELECT 1 FROM pg_policies WHERE schemaname='public' AND tablename='builder_company_invites' AND policyname='Company admins can view invites') THEN
    EXECUTE 'DROP POLICY "Company admins can view invites" ON public.builder_company_invites';
  END IF;
  IF EXISTS (SELECT 1 FROM pg_policies WHERE schemaname='public' AND tablename='builder_company_invites' AND policyname='Company admins can update invites') THEN
    EXECUTE 'DROP POLICY "Company admins can update invites" ON public.builder_company_invites';
  END IF;
END $$;

CREATE POLICY "Company members can view their company"
ON public.builder_companies
FOR SELECT
TO authenticated
USING (
  EXISTS (
    SELECT 1
    FROM public.builder_company_memberships m
    WHERE m.company_id = builder_companies.id
      AND m.profile_id = public.get_my_profile_id()
      AND m.status IN ('active','pending')
  )
);

CREATE POLICY "Company admins can update their company"
ON public.builder_companies
FOR UPDATE
TO authenticated
USING (public.is_builder_company_admin(builder_companies.id))
WITH CHECK (public.is_builder_company_admin(builder_companies.id));

CREATE POLICY "Members can view company memberships"
ON public.builder_company_memberships
FOR SELECT
TO authenticated
USING (
  EXISTS (
    SELECT 1
    FROM public.builder_company_memberships me
    WHERE me.company_id = builder_company_memberships.company_id
      AND me.profile_id = public.get_my_profile_id()
      AND me.status IN ('active','pending')
  )
);

CREATE POLICY "Company admins can update memberships"
ON public.builder_company_memberships
FOR UPDATE
TO authenticated
USING (public.is_builder_company_admin(builder_company_memberships.company_id))
WITH CHECK (public.is_builder_company_admin(builder_company_memberships.company_id));

CREATE POLICY "Company admins can view invites"
ON public.builder_company_invites
FOR SELECT
TO authenticated
USING (public.is_builder_company_admin(builder_company_invites.company_id));

CREATE POLICY "Company admins can update invites"
ON public.builder_company_invites
FOR UPDATE
TO authenticated
USING (public.is_builder_company_admin(builder_company_invites.company_id))
WITH CHECK (public.is_builder_company_admin(builder_company_invites.company_id));
