-- Fix the security definer view issue by recreating with SECURITY INVOKER
DROP VIEW IF EXISTS public.jobs_public;

CREATE VIEW public.jobs_public
WITH (security_invoker = true)
AS
SELECT 
  j.id,
  j.builder_id,
  j.trade_type,
  -- Only show budget to job owner or accepted bidders
  CASE 
    WHEN j.builder_id IN (SELECT id FROM profiles WHERE user_id = auth.uid())
    OR j.id IN (SELECT job_id FROM bids WHERE subcontractor_id IN (SELECT id FROM profiles WHERE user_id = auth.uid()) AND status = 'accepted')
    THEN j.budget_min
    ELSE NULL
  END as budget_min,
  CASE 
    WHEN j.builder_id IN (SELECT id FROM profiles WHERE user_id = auth.uid())
    OR j.id IN (SELECT job_id FROM bids WHERE subcontractor_id IN (SELECT id FROM profiles WHERE user_id = auth.uid()) AND status = 'accepted')
    THEN j.budget_max
    ELSE NULL
  END as budget_max,
  j.start_date,
  j.end_date,
  j.status,
  j.insurance_required,
  j.created_at,
  j.updated_at,
  j.title,
  j.description,
  -- Only show site_access_details to job owner, accepted bidders, or approved site visit requesters
  CASE 
    WHEN j.builder_id IN (SELECT id FROM profiles WHERE user_id = auth.uid())
    OR j.id IN (SELECT job_id FROM bids WHERE subcontractor_id IN (SELECT id FROM profiles WHERE user_id = auth.uid()) AND status = 'accepted')
    OR j.id IN (SELECT job_id FROM site_visit_requests WHERE subcontractor_id IN (SELECT id FROM profiles WHERE user_id = auth.uid()) AND status = 'approved')
    THEN j.site_access_details
    ELSE NULL
  END as site_access_details,
  -- Show suburb/state to all, but full location only to authorized users
  j.suburb,
  j.state,
  CASE 
    WHEN j.builder_id IN (SELECT id FROM profiles WHERE user_id = auth.uid())
    OR j.id IN (SELECT job_id FROM bids WHERE subcontractor_id IN (SELECT id FROM profiles WHERE user_id = auth.uid()) AND status = 'accepted')
    OR j.id IN (SELECT job_id FROM site_visit_requests WHERE subcontractor_id IN (SELECT id FROM profiles WHERE user_id = auth.uid()) AND status = 'approved')
    THEN j.location
    ELSE COALESCE(j.suburb || ', ' || j.state, j.suburb, j.state, 'Location hidden')
  END as location,
  j.images
FROM jobs j;