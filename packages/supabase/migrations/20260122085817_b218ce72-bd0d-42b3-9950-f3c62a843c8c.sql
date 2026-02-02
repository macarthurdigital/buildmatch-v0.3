-- Inactivity handling for accepted jobs (message-based activity)

-- 1) Tables
CREATE TABLE IF NOT EXISTS public.job_inactivity_flags (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  job_id uuid NOT NULL REFERENCES public.jobs(id) ON DELETE CASCADE,
  flagged_by_profile_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  inactive_profile_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  flagged_at timestamptz NOT NULL DEFAULT now(),
  response_deadline_at timestamptz NOT NULL,
  resolved_at timestamptz NULL,
  resolved_reason text NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_job_inactivity_flags_job_active
  ON public.job_inactivity_flags (job_id)
  WHERE resolved_at IS NULL;

CREATE INDEX IF NOT EXISTS idx_job_inactivity_flags_inactive_active
  ON public.job_inactivity_flags (inactive_profile_id)
  WHERE resolved_at IS NULL;

CREATE TABLE IF NOT EXISTS public.inactivity_strikes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  profile_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  job_id uuid NULL REFERENCES public.jobs(id) ON DELETE SET NULL,
  flag_id uuid NULL REFERENCES public.job_inactivity_flags(id) ON DELETE SET NULL,
  reason text NOT NULL DEFAULT 'inactivity',
  notes text NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  removed_at timestamptz NULL,
  removed_by uuid NULL
);

CREATE INDEX IF NOT EXISTS idx_inactivity_strikes_profile_active
  ON public.inactivity_strikes (profile_id)
  WHERE removed_at IS NULL;

-- 2) Jobs tracking columns
ALTER TABLE public.jobs
  ADD COLUMN IF NOT EXISTS last_message_at timestamptz;

ALTER TABLE public.jobs
  ADD COLUMN IF NOT EXISTS active_inactivity_flag_id uuid;

-- Backfill for existing rows
UPDATE public.jobs
SET last_message_at = COALESCE(last_message_at, updated_at, created_at, now());

-- Default for new rows
ALTER TABLE public.jobs
  ALTER COLUMN last_message_at SET DEFAULT now();

-- FK after table exists
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conname = 'jobs_active_inactivity_flag_id_fkey'
  ) THEN
    ALTER TABLE public.jobs
      ADD CONSTRAINT jobs_active_inactivity_flag_id_fkey
      FOREIGN KEY (active_inactivity_flag_id)
      REFERENCES public.job_inactivity_flags(id)
      ON DELETE SET NULL;
  END IF;
END$$;

-- 3) Trigger to update last_message_at + clear flag on response
CREATE OR REPLACE FUNCTION public.handle_message_activity_for_job()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_job_id uuid;
  v_active_flag_id uuid;
BEGIN
  -- Get job_id from conversation
  SELECT job_id INTO v_job_id
  FROM public.conversations
  WHERE id = NEW.conversation_id;

  IF v_job_id IS NULL THEN
    RETURN NEW;
  END IF;

  -- Update last_message_at
  UPDATE public.jobs
  SET last_message_at = COALESCE(NEW.created_at, now()),
      updated_at = now()
  WHERE id = v_job_id;

  -- If there is an active inactivity flag AND the inactive user responded, resolve it
  SELECT active_inactivity_flag_id INTO v_active_flag_id
  FROM public.jobs
  WHERE id = v_job_id;

  IF v_active_flag_id IS NOT NULL THEN
    UPDATE public.job_inactivity_flags
    SET resolved_at = now(),
        resolved_reason = 'responded'
    WHERE id = v_active_flag_id
      AND resolved_at IS NULL
      AND inactive_profile_id = NEW.sender_id
      AND response_deadline_at > now();

    -- If it was resolved, clear active flag pointer
    IF FOUND THEN
      UPDATE public.jobs
      SET active_inactivity_flag_id = NULL,
          updated_at = now()
      WHERE id = v_job_id;
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_trigger WHERE tgname = 'trg_messages_job_activity'
  ) THEN
    CREATE TRIGGER trg_messages_job_activity
    AFTER INSERT ON public.messages
    FOR EACH ROW
    EXECUTE FUNCTION public.handle_message_activity_for_job();
  END IF;
END$$;

-- 4) RLS
ALTER TABLE public.job_inactivity_flags ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.inactivity_strikes ENABLE ROW LEVEL SECURITY;

-- Flags: participants + admin can view
DROP POLICY IF EXISTS "job_inactivity_flags_select_participants" ON public.job_inactivity_flags;
CREATE POLICY "job_inactivity_flags_select_participants"
ON public.job_inactivity_flags
FOR SELECT
USING (
  public.has_role(auth.uid(), 'admin')
  OR EXISTS (
    SELECT 1
    FROM public.jobs j
    WHERE j.id = job_inactivity_flags.job_id
      AND (
        j.builder_id = public.get_my_profile_id()
        OR EXISTS (
          SELECT 1
          FROM public.bids b
          WHERE b.job_id = j.id
            AND b.status = 'accepted'
            AND b.subcontractor_id = public.get_my_profile_id()
        )
      )
  )
);

-- Flags: participants can create a flag for their job
DROP POLICY IF EXISTS "job_inactivity_flags_insert_participants" ON public.job_inactivity_flags;
CREATE POLICY "job_inactivity_flags_insert_participants"
ON public.job_inactivity_flags
FOR INSERT
WITH CHECK (
  flagged_by_profile_id = public.get_my_profile_id()
  AND EXISTS (
    SELECT 1
    FROM public.jobs j
    WHERE j.id = job_inactivity_flags.job_id
      AND (
        j.builder_id = public.get_my_profile_id()
        OR EXISTS (
          SELECT 1
          FROM public.bids b
          WHERE b.job_id = j.id
            AND b.status = 'accepted'
            AND b.subcontractor_id = public.get_my_profile_id()
        )
      )
  )
);

-- Strikes: admin only
DROP POLICY IF EXISTS "inactivity_strikes_admin_all" ON public.inactivity_strikes;
CREATE POLICY "inactivity_strikes_admin_all"
ON public.inactivity_strikes
FOR ALL
USING (public.has_role(auth.uid(), 'admin'))
WITH CHECK (public.has_role(auth.uid(), 'admin'));
