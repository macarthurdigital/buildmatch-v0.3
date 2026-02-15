
-- Enable realtime for job-related tables
-- This allows job detail pages to receive live updates when changes occur

ALTER PUBLICATION supabase_realtime ADD TABLE public.job_milestones;
ALTER PUBLICATION supabase_realtime ADD TABLE public.bids;
ALTER PUBLICATION supabase_realtime ADD TABLE public.time_logs;
ALTER PUBLICATION supabase_realtime ADD TABLE public.job_variations;
ALTER PUBLICATION supabase_realtime ADD TABLE public.site_visit_requests;
ALTER PUBLICATION supabase_realtime ADD TABLE public.job_completion_requests;
ALTER PUBLICATION supabase_realtime ADD TABLE public.job_issues;
ALTER PUBLICATION supabase_realtime ADD TABLE public.jobs;
