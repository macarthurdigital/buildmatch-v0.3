-- Fix 403 when accessing bids (GET /rest/v1/bids)
-- RLS policies exist; authenticated and anon roles need table-level GRANTs

GRANT SELECT, INSERT, UPDATE, DELETE ON public.bids TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.bids TO anon;

-- Fix RLS policy - subcontractor_id references profiles.id, not auth.uid()
DROP POLICY IF EXISTS "View own bids" ON public.bids;
DROP POLICY IF EXISTS "Builders view bids on own jobs" ON public.bids;
DROP POLICY IF EXISTS "Subcontractors insert bids" ON public.bids;
DROP POLICY IF EXISTS "Subcontractors update own bids" ON public.bids;

-- Subcontractors can see their own bids
CREATE POLICY "View own bids"
ON public.bids FOR SELECT
TO anon, authenticated
USING (
    EXISTS (
        SELECT 1 FROM public.profiles
        WHERE profiles.user_id = auth.uid()
        AND profiles.id = bids.subcontractor_id
    )
);

-- Builders can see bids on their jobs
CREATE POLICY "Builders view bids on own jobs"
ON public.bids FOR SELECT
TO anon, authenticated
USING (
    EXISTS (
        SELECT 1 FROM public.jobs
        JOIN public.profiles ON profiles.id = jobs.builder_id
        WHERE jobs.id = bids.job_id
        AND profiles.user_id = auth.uid()
    )
);

-- Subcontractors can insert bids
CREATE POLICY "Subcontractors insert bids"
ON public.bids FOR INSERT
TO anon, authenticated
WITH CHECK (
    EXISTS (
        SELECT 1 FROM public.profiles
        WHERE profiles.user_id = auth.uid()
        AND profiles.id = bids.subcontractor_id
        AND profiles.role = 'subcontractor'
    )
);

-- Subcontractors can update their own bids
CREATE POLICY "Subcontractors update own bids"
ON public.bids FOR UPDATE
TO anon, authenticated
USING (
    EXISTS (
        SELECT 1 FROM public.profiles
        WHERE profiles.user_id = auth.uid()
        AND profiles.id = bids.subcontractor_id
    )
)
WITH CHECK (
    EXISTS (
        SELECT 1 FROM public.profiles
        WHERE profiles.user_id = auth.uid()
        AND profiles.id = bids.subcontractor_id
    )
);
