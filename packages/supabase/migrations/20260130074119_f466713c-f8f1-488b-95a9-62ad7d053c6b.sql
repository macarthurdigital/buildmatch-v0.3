-- Prevent duplicate pending timesheet submissions for the same bid + subcontractor + work date
-- (Builders should see a single submission per day; subcontractors should update the existing pending one.)
CREATE UNIQUE INDEX IF NOT EXISTS time_logs_unique_pending_per_day
ON public.time_logs (bid_id, subcontractor_id, work_date)
WHERE status = 'pending';
