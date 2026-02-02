-- Comprehensive GRANTs for all tables with RLS that are missing table-level permissions
-- This ensures authenticated users can access tables even when RLS policies exist
-- Note: RLS policies will still enforce row-level access control

-- Core tables
GRANT SELECT, INSERT, UPDATE ON public.reviews TO authenticated;
GRANT SELECT, INSERT ON public.review_categories TO authenticated;
GRANT SELECT, INSERT, UPDATE ON public.subcontractor_profiles TO authenticated;
GRANT SELECT, INSERT, DELETE ON public.user_roles TO authenticated; -- Admins need INSERT/DELETE
GRANT SELECT ON public.user_badges TO authenticated;
GRANT SELECT ON public.subscriptions TO authenticated;
GRANT SELECT, INSERT ON public.referrals TO authenticated;

-- Job-related tables
GRANT SELECT, INSERT, UPDATE ON public.job_milestones TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.bid_milestones TO authenticated;
GRANT SELECT, INSERT, DELETE ON public.job_invites TO authenticated; -- No UPDATE policy
GRANT SELECT, INSERT, UPDATE ON public.job_variations TO authenticated;
GRANT SELECT, INSERT ON public.job_variation_history TO authenticated;
GRANT SELECT, INSERT, UPDATE ON public.job_completion_requests TO authenticated;

-- Trust & Safety tables
GRANT SELECT, INSERT, UPDATE ON public.job_inactivity_flags TO authenticated;
GRANT SELECT ON public.inactivity_strikes TO authenticated; -- Admin only
GRANT SELECT ON public.late_payment_strikes TO authenticated; -- Admin and builders only

-- Support tables
GRANT SELECT, INSERT, UPDATE ON public.support_messages TO authenticated;

-- Notification tables
GRANT SELECT, INSERT, UPDATE, DELETE ON public.pending_job_notifications TO authenticated; -- Admin only via RLS

-- Company tables
GRANT SELECT, UPDATE ON public.builder_companies TO authenticated; -- SELECT and UPDATE only per policies
GRANT SELECT, UPDATE ON public.builder_company_memberships TO authenticated; -- SELECT and UPDATE only per policies
GRANT SELECT, UPDATE ON public.builder_company_invites TO authenticated; -- SELECT and UPDATE only per policies

-- Financial tables
-- Note: bank_details table was dropped in migration 20260114072427 (Stripe handles payment info)
-- GRANT SELECT, INSERT, UPDATE ON public.bank_details TO authenticated;
