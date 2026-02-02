-- Allow users to view profiles of builders who posted jobs they can see
-- This enables subcontractors to see builder names/companies on job listings
-- and access the "Message Builder" functionality

CREATE POLICY "Users can view job owner profiles"
ON public.profiles
FOR SELECT
USING (
    -- Allow viewing profile of anyone who posted a job that the user can see
    id IN (
        SELECT DISTINCT j.builder_id 
        FROM public.jobs j
        WHERE j.status IN ('open', 'in_progress', 'completed')
    )
);