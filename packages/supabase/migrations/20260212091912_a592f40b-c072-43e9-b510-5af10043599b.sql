
-- Add IP address and acceptance tracking to job_variations for mutual acceptance workflow
ALTER TABLE public.job_variations 
  ADD COLUMN IF NOT EXISTS proposer_ip_address text,
  ADD COLUMN IF NOT EXISTS acceptor_ip_address text;

-- Update the log_variation_change trigger to capture acceptance details
CREATE OR REPLACE FUNCTION public.log_variation_change()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
  IF TG_OP = 'INSERT' THEN
    INSERT INTO public.job_variation_history (variation_id, action, performed_by, new_values)
    VALUES (NEW.id, 'created', NEW.requested_by, to_jsonb(NEW));
  ELSIF TG_OP = 'UPDATE' THEN
    IF OLD.status != NEW.status THEN
      INSERT INTO public.job_variation_history (variation_id, action, performed_by, old_values, new_values, notes)
      VALUES (
        NEW.id,
        CASE 
          WHEN NEW.status = 'approved' THEN 'approved'
          WHEN NEW.status = 'rejected' THEN 'rejected'
          WHEN NEW.status = 'withdrawn' THEN 'withdrawn'
          ELSE 'updated'
        END,
        COALESCE(NEW.reviewed_by, NEW.requested_by),
        to_jsonb(OLD),
        to_jsonb(NEW),
        NEW.review_notes
      );
    END IF;
  END IF;
  RETURN NEW;
END;
$function$;
