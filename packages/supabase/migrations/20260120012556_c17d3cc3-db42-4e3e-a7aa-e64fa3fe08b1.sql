-- Create table to track pending job notifications for delayed delivery
CREATE TABLE public.pending_job_notifications (
    id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
    job_id uuid NOT NULL REFERENCES public.jobs(id) ON DELETE CASCADE,
    profile_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    send_at timestamp with time zone NOT NULL,
    created_at timestamp with time zone NOT NULL DEFAULT now(),
    sent_at timestamp with time zone,
    UNIQUE(job_id, profile_id)
);

-- Enable RLS
ALTER TABLE public.pending_job_notifications ENABLE ROW LEVEL SECURITY;

-- Only allow system/admin access (service role will handle this)
CREATE POLICY "Admins can manage pending notifications"
ON public.pending_job_notifications
FOR ALL
USING (public.has_role(auth.uid(), 'admin'))
WITH CHECK (public.has_role(auth.uid(), 'admin'));

-- Index for efficient querying of pending notifications
CREATE INDEX idx_pending_notifications_send_at ON public.pending_job_notifications(send_at) WHERE sent_at IS NULL;