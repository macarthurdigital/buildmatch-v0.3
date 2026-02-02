-- Drop and recreate the jobs_public view to include street_name for all users
DROP VIEW IF EXISTS public.jobs_public;

CREATE VIEW public.jobs_public AS
SELECT 
    id,
    builder_id,
    trade_type,
    CASE
        WHEN (builder_id IN (SELECT profiles.id FROM profiles WHERE profiles.user_id = auth.uid())) 
          OR (id IN (SELECT bids.job_id FROM bids WHERE (bids.subcontractor_id IN (SELECT profiles.id FROM profiles WHERE profiles.user_id = auth.uid())) AND bids.status = 'accepted'::bid_status)) 
        THEN budget_min
        ELSE NULL::numeric
    END AS budget_min,
    CASE
        WHEN (builder_id IN (SELECT profiles.id FROM profiles WHERE profiles.user_id = auth.uid())) 
          OR (id IN (SELECT bids.job_id FROM bids WHERE (bids.subcontractor_id IN (SELECT profiles.id FROM profiles WHERE profiles.user_id = auth.uid())) AND bids.status = 'accepted'::bid_status)) 
        THEN budget_max
        ELSE NULL::numeric
    END AS budget_max,
    start_date,
    end_date,
    status,
    insurance_required,
    created_at,
    updated_at,
    title,
    description,
    CASE
        WHEN (builder_id IN (SELECT profiles.id FROM profiles WHERE profiles.user_id = auth.uid())) 
          OR (id IN (SELECT bids.job_id FROM bids WHERE (bids.subcontractor_id IN (SELECT profiles.id FROM profiles WHERE profiles.user_id = auth.uid())) AND bids.status = 'accepted'::bid_status)) 
          OR (id IN (SELECT site_visit_requests.job_id FROM site_visit_requests WHERE (site_visit_requests.subcontractor_id IN (SELECT profiles.id FROM profiles WHERE profiles.user_id = auth.uid())) AND site_visit_requests.status = 'approved'::text)) 
        THEN site_access_details
        ELSE NULL::text
    END AS site_access_details,
    suburb,
    state,
    -- Street name is now visible to everyone (no street number = safe to show for bidding purposes)
    street_name,
    CASE
        WHEN (builder_id IN (SELECT profiles.id FROM profiles WHERE profiles.user_id = auth.uid())) 
          OR (id IN (SELECT bids.job_id FROM bids WHERE (bids.subcontractor_id IN (SELECT profiles.id FROM profiles WHERE profiles.user_id = auth.uid())) AND bids.status = 'accepted'::bid_status)) 
          OR (id IN (SELECT site_visit_requests.job_id FROM site_visit_requests WHERE (site_visit_requests.subcontractor_id IN (SELECT profiles.id FROM profiles WHERE profiles.user_id = auth.uid())) AND site_visit_requests.status = 'approved'::text)) 
        THEN location
        ELSE COALESCE((suburb || ', '::text) || state, suburb, state, 'Location hidden'::text)
    END AS location,
    images
FROM jobs j;