-- Fix 403 when creating job_issues (cancelling jobs) - the INSERT policy references bids
-- Also grant permissions on job_issues and bids tables

GRANT SELECT, INSERT, UPDATE, DELETE ON public.bids TO authenticated;
GRANT SELECT, INSERT, UPDATE ON public.job_issues TO authenticated;
