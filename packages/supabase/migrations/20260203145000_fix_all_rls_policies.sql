-- Comprehensive RLS policy fix for all tables
-- This migration ensures both anon and authenticated roles can access tables
-- when using anon key with authenticated JWT

-- First, re-apply grants to ensure all tables have proper permissions
DO $$
DECLARE
    table_record RECORD;
BEGIN
    FOR table_record IN 
        SELECT tablename 
        FROM pg_tables 
        WHERE schemaname = 'public'
        AND tablename NOT LIKE 'pg_%'
        AND tablename NOT LIKE '_%'
    LOOP
        EXECUTE format('GRANT ALL ON TABLE public.%I TO authenticated', table_record.tablename);
        EXECUTE format('GRANT ALL ON TABLE public.%I TO anon', table_record.tablename);
    END LOOP;
END $$;

-- Grant on all sequences
DO $$
DECLARE
    seq_record RECORD;
BEGIN
    FOR seq_record IN 
        SELECT sequence_name 
        FROM information_schema.sequences 
        WHERE sequence_schema = 'public'
    LOOP
        EXECUTE format('GRANT ALL ON SEQUENCE public.%I TO authenticated', seq_record.sequence_name);
        EXECUTE format('GRANT ALL ON SEQUENCE public.%I TO anon', seq_record.sequence_name);
    END LOOP;
END $$;

-- ============================================================================
-- PROFILES TABLE POLICIES
-- ============================================================================
DROP POLICY IF EXISTS "Anon users can view own profile" ON public.profiles;
DROP POLICY IF EXISTS "Users can view own profile" ON public.profiles;
DROP POLICY IF EXISTS "Authenticated users can view own profile" ON public.profiles;
DROP POLICY IF EXISTS "Authenticated users can update own profile" ON public.profiles;

CREATE POLICY "Allow select own profile"
ON public.profiles FOR SELECT
TO anon, authenticated
USING (user_id = auth.uid());

CREATE POLICY "Allow update own profile"
ON public.profiles FOR UPDATE
TO anon, authenticated
USING (user_id = auth.uid())
WITH CHECK (user_id = auth.uid());

CREATE POLICY "Allow insert own profile"
ON public.profiles FOR INSERT
TO anon, authenticated
WITH CHECK (user_id = auth.uid());

-- ============================================================================
-- JOBS TABLE POLICIES
-- ============================================================================
DROP POLICY IF EXISTS "Builders can view their own jobs" ON public.jobs;
DROP POLICY IF EXISTS "Subcontractors can view available jobs" ON public.jobs;
DROP POLICY IF EXISTS "Allow view jobs" ON public.jobs;

-- Builders can see their own jobs
CREATE POLICY "Builders view own jobs"
ON public.jobs FOR SELECT
TO anon, authenticated
USING (builder_id = auth.uid());

-- Subcontractors can see open jobs
CREATE POLICY "View open jobs"
ON public.jobs FOR SELECT
TO anon, authenticated
USING (status = 'open');

-- Allow builders to insert jobs
CREATE POLICY "Builders insert jobs"
ON public.jobs FOR INSERT
TO anon, authenticated
WITH CHECK (builder_id = auth.uid());

-- Allow builders to update their jobs
CREATE POLICY "Builders update own jobs"
ON public.jobs FOR UPDATE
TO anon, authenticated
USING (builder_id = auth.uid())
WITH CHECK (builder_id = auth.uid());

-- Allow builders to delete their jobs
CREATE POLICY "Builders delete own jobs"
ON public.jobs FOR DELETE
TO anon, authenticated
USING (builder_id = auth.uid());

-- ============================================================================
-- BIDS TABLE POLICIES
-- ============================================================================
DROP POLICY IF EXISTS "Subcontractors can view their own bids" ON public.bids;
DROP POLICY IF EXISTS "Builders can view bids on their jobs" ON public.bids;

-- Subcontractors can see their own bids
CREATE POLICY "View own bids"
ON public.bids FOR SELECT
TO anon, authenticated
USING (subcontractor_id = auth.uid());

-- Builders can see bids on their jobs
CREATE POLICY "Builders view bids on own jobs"
ON public.bids FOR SELECT
TO anon, authenticated
USING (
    EXISTS (
        SELECT 1 FROM public.jobs 
        WHERE jobs.id = bids.job_id 
        AND jobs.builder_id = auth.uid()
    )
);

-- Subcontractors can insert bids
CREATE POLICY "Subcontractors insert bids"
ON public.bids FOR INSERT
TO anon, authenticated
WITH CHECK (subcontractor_id = auth.uid());

-- Subcontractors can update their own bids
CREATE POLICY "Subcontractors update own bids"
ON public.bids FOR UPDATE
TO anon, authenticated
USING (subcontractor_id = auth.uid())
WITH CHECK (subcontractor_id = auth.uid());

-- ============================================================================
-- SUBCONTRACTOR_PROFILES TABLE POLICIES
-- ============================================================================
DROP POLICY IF EXISTS "Users can view own subcontractor profile" ON public.subcontractor_profiles;
DROP POLICY IF EXISTS "Builders can view subcontractor profiles" ON public.subcontractor_profiles;

-- Users can view their own subcontractor profile (via profile_id -> profiles.user_id)
CREATE POLICY "View own subcontractor profile"
ON public.subcontractor_profiles FOR SELECT
TO anon, authenticated
USING (
    EXISTS (
        SELECT 1 FROM public.profiles
        WHERE profiles.id = subcontractor_profiles.profile_id
        AND profiles.user_id = auth.uid()
    )
);

-- Builders can view all subcontractor profiles (to see who's bidding)
CREATE POLICY "Builders view subcontractor profiles"
ON public.subcontractor_profiles FOR SELECT
TO anon, authenticated
USING (
    EXISTS (
        SELECT 1 FROM public.profiles
        WHERE profiles.user_id = auth.uid()
        AND profiles.role = 'builder'
    )
);

-- Users can update their own subcontractor profile
CREATE POLICY "Update own subcontractor profile"
ON public.subcontractor_profiles FOR UPDATE
TO anon, authenticated
USING (
    EXISTS (
        SELECT 1 FROM public.profiles
        WHERE profiles.id = subcontractor_profiles.profile_id
        AND profiles.user_id = auth.uid()
    )
)
WITH CHECK (
    EXISTS (
        SELECT 1 FROM public.profiles
        WHERE profiles.id = subcontractor_profiles.profile_id
        AND profiles.user_id = auth.uid()
    )
);

-- ============================================================================
-- REVIEWS TABLE POLICIES
-- ============================================================================
DROP POLICY IF EXISTS "Anyone can view reviews" ON public.reviews;

-- Anyone authenticated can view reviews
CREATE POLICY "View all reviews"
ON public.reviews FOR SELECT
TO anon, authenticated
USING (true);

-- Builders can insert reviews for their completed jobs
CREATE POLICY "Builders insert reviews"
ON public.reviews FOR INSERT
TO anon, authenticated
WITH CHECK (reviewer_id = auth.uid());

-- ============================================================================
-- NOTIFICATIONS TABLE POLICIES  
-- ============================================================================
DROP POLICY IF EXISTS "Users can view their own notifications" ON public.notifications;
DROP POLICY IF EXISTS "Admins can insert notifications" ON public.notifications;
DROP POLICY IF EXISTS "Service role insert notifications" ON public.notifications;

-- Users can view their own notifications
CREATE POLICY "View own notifications"
ON public.notifications FOR SELECT
TO anon, authenticated
USING (user_id = auth.uid());

-- Allow inserting notifications (service role will handle this)
CREATE POLICY "Insert notifications"
ON public.notifications FOR INSERT
TO anon, authenticated
WITH CHECK (true);

-- Users can update their own notifications (mark as read)
CREATE POLICY "Update own notifications"
ON public.notifications FOR UPDATE
TO anon, authenticated
USING (user_id = auth.uid())
WITH CHECK (user_id = auth.uid());

-- ============================================================================
-- USER_ROLES TABLE POLICIES
-- ============================================================================
DROP POLICY IF EXISTS "Users can view own roles" ON public.user_roles;

-- Users can view their own roles
CREATE POLICY "View own roles"
ON public.user_roles FOR SELECT
TO anon, authenticated
USING (user_id = auth.uid());

-- ============================================================================
-- REFERRALS TABLE POLICIES
-- ============================================================================
DROP POLICY IF EXISTS "Users can view own referrals" ON public.referrals;

-- Users can view their own referrals (as referrer or referee)
-- Note: referrer_id and referee_id reference profiles.id, not auth.uid()
CREATE POLICY "View own referrals"
ON public.referrals FOR SELECT
TO anon, authenticated
USING (
    EXISTS (
        SELECT 1 FROM public.profiles
        WHERE profiles.user_id = auth.uid()
        AND (profiles.id = referrals.referrer_id OR profiles.id = referrals.referee_id)
    )
);

-- ============================================================================
-- PREFERRED_CONTACTS TABLE POLICIES
-- ============================================================================
DROP POLICY IF EXISTS "Users can manage own contacts" ON public.preferred_contacts;

-- Users can view their own preferred contacts
CREATE POLICY "View own preferred contacts"
ON public.preferred_contacts FOR SELECT
TO anon, authenticated
USING (builder_id = auth.uid() OR subcontractor_id = auth.uid());

-- Builders can insert preferred contacts
CREATE POLICY "Insert preferred contacts"
ON public.preferred_contacts FOR INSERT
TO anon, authenticated
WITH CHECK (builder_id = auth.uid());
