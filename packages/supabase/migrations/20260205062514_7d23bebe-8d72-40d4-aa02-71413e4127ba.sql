-- Add RLS policy for admins to view all job issues/disputes
CREATE POLICY "Admins can view all job issues"
ON public.job_issues
FOR SELECT
USING (has_role(auth.uid(), 'admin'::app_role));

-- Add RLS policy for admins to update job issues (for mediation/resolution)
CREATE POLICY "Admins can update all job issues"
ON public.job_issues
FOR UPDATE
USING (has_role(auth.uid(), 'admin'::app_role))
WITH CHECK (has_role(auth.uid(), 'admin'::app_role));