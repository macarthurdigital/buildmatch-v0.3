-- Add RLS policy for admins to update jobs
CREATE POLICY "Admins can update any job" 
ON public.jobs 
FOR UPDATE 
USING (has_role(auth.uid(), 'admin'::app_role))
WITH CHECK (has_role(auth.uid(), 'admin'::app_role));