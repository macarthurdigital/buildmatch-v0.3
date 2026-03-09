-- Prevent non-admin users from changing admin-managed dispute fields.
CREATE OR REPLACE FUNCTION public.guard_job_issues_admin_fields()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  IF auth.role() = 'service_role' THEN
    RETURN NEW;
  END IF;

  IF public.has_role(auth.uid(), 'admin'::app_role) THEN
    RETURN NEW;
  END IF;

  IF NEW.mediation_recommendation IS DISTINCT FROM OLD.mediation_recommendation
    OR NEW.mediation_completed_at IS DISTINCT FROM OLD.mediation_completed_at
    OR NEW.arbitration_started_at IS DISTINCT FROM OLD.arbitration_started_at
    OR NEW.arbitration_fee_paid IS DISTINCT FROM OLD.arbitration_fee_paid
    OR NEW.arbitration_decision IS DISTINCT FROM OLD.arbitration_decision
    OR NEW.arbitration_completed_at IS DISTINCT FROM OLD.arbitration_completed_at
    OR NEW.resolved_by IS DISTINCT FROM OLD.resolved_by
  THEN
    RAISE EXCEPTION 'Only admins can modify admin-managed dispute fields';
  END IF;

  IF NEW.status IS DISTINCT FROM OLD.status AND NEW.status = 'in_arbitration' THEN
    RAISE EXCEPTION 'Only admins can escalate disputes to arbitration';
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS guard_job_issues_admin_fields ON public.job_issues;

CREATE TRIGGER guard_job_issues_admin_fields
BEFORE UPDATE ON public.job_issues
FOR EACH ROW
EXECUTE FUNCTION public.guard_job_issues_admin_fields();
