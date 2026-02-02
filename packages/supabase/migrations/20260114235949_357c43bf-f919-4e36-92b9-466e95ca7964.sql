-- SECURITY FIX: Protect job budgets and bid details from competitors

-- Step 1: Create a secure view for jobs that hides budget info from non-owners
-- Subcontractors see jobs WITHOUT budget details, builders see their own jobs WITH budgets
CREATE OR REPLACE VIEW public.jobs_public
WITH (security_invoker=on) AS
  SELECT 
    id,
    builder_id,
    trade_type,
    -- Only show budget to the job owner
    CASE 
      WHEN builder_id IN (SELECT id FROM profiles WHERE user_id = auth.uid()) 
      THEN budget_min 
      ELSE NULL 
    END as budget_min,
    CASE 
      WHEN builder_id IN (SELECT id FROM profiles WHERE user_id = auth.uid()) 
      THEN budget_max 
      ELSE NULL 
    END as budget_max,
    start_date,
    end_date,
    status,
    insurance_required,
    created_at,
    updated_at,
    title,
    description,
    location,
    suburb,
    state,
    site_access_details,
    images
  FROM public.jobs;

GRANT SELECT ON public.jobs_public TO authenticated;

-- Step 2: Create a function to get bid count for a job (without exposing bid details)
-- This allows subcontractors to see how many bids a job has without seeing pricing
CREATE OR REPLACE FUNCTION public.get_job_bid_count(job_uuid uuid)
RETURNS integer
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT COUNT(*)::integer
  FROM bids
  WHERE job_id = job_uuid
    AND status != 'withdrawn';
$$;

-- Step 3: Update the bids RLS policy - subcontractors should ONLY see their own bids
-- Builders can see all bids on their jobs
DROP POLICY IF EXISTS "Subcontractors can view own bids" ON public.bids;

-- Policy for subcontractors: can ONLY see their own bids
CREATE POLICY "Subcontractors can view own bids only"
  ON public.bids FOR SELECT
  USING (
    subcontractor_id IN (
      SELECT id FROM profiles WHERE user_id = auth.uid()
    )
  );

-- Separate policy for builders: can see all bids on their jobs
CREATE POLICY "Builders can view all bids on their jobs"
  ON public.bids FOR SELECT
  USING (
    job_id IN (
      SELECT id FROM jobs 
      WHERE builder_id IN (
        SELECT id FROM profiles WHERE user_id = auth.uid()
      )
    )
  );

-- Step 4: Also allow admins to view all bids
CREATE POLICY "Admins can view all bids"
  ON public.bids FOR SELECT
  USING (has_role(auth.uid(), 'admin'));