ALTER TABLE public.site_visit_requests
ADD COLUMN IF NOT EXISTS response_required_from TEXT,
ADD COLUMN IF NOT EXISTS last_proposed_by TEXT;

DO $$
BEGIN
	IF NOT EXISTS (
		SELECT 1 FROM pg_constraint
		WHERE conname = 'site_visit_requests_response_required_from_check'
	) THEN
		ALTER TABLE public.site_visit_requests
		ADD CONSTRAINT site_visit_requests_response_required_from_check
		CHECK (
			response_required_from IS NULL
			OR response_required_from IN ('builder', 'subcontractor')
		);
	END IF;

	IF NOT EXISTS (
		SELECT 1 FROM pg_constraint
		WHERE conname = 'site_visit_requests_last_proposed_by_check'
	) THEN
		ALTER TABLE public.site_visit_requests
		ADD CONSTRAINT site_visit_requests_last_proposed_by_check
		CHECK (
			last_proposed_by IS NULL
			OR last_proposed_by IN ('builder', 'subcontractor')
		);
	END IF;

	IF NOT EXISTS (
		SELECT 1 FROM pg_constraint
		WHERE conname = 'site_visit_requests_pending_turn_metadata_check'
	) THEN
		ALTER TABLE public.site_visit_requests
		ADD CONSTRAINT site_visit_requests_pending_turn_metadata_check
		CHECK (
			status <> 'pending'
			OR (
				response_required_from IS NOT NULL
				AND last_proposed_by IS NOT NULL
			)
		);
	END IF;
END $$;

UPDATE public.site_visit_requests
SET
	response_required_from = CASE
		WHEN status = 'pending' THEN 'builder'
		ELSE NULL
	END,
	last_proposed_by = CASE
		WHEN status = 'pending' THEN 'subcontractor'
		ELSE NULL
	END
WHERE response_required_from IS NULL
	OR last_proposed_by IS NULL;
