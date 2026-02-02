-- =====================================================
-- Security Fix: Storage Buckets and Validation
-- =====================================================

-- 1. Make storage buckets private to prevent unauthorized access
UPDATE storage.buckets 
SET public = false 
WHERE id IN ('job-attachments', 'swms-documents');

-- 2. Drop existing overly permissive SELECT policies
DROP POLICY IF EXISTS "Anyone can view job attachments" ON storage.objects;
DROP POLICY IF EXISTS "Anyone can view swms documents" ON storage.objects;

-- 3. Create secure SELECT policies for job-attachments
CREATE POLICY "Users can view relevant job attachments"
ON storage.objects FOR SELECT
USING (
  bucket_id = 'job-attachments' AND (
    -- File owner can view
    auth.uid()::text = (storage.foldername(name))[1]
    OR
    -- Builder who owns the job can view
    EXISTS (
      SELECT 1 FROM jobs j
      JOIN profiles p ON j.builder_id = p.id
      WHERE j.id::text = (storage.foldername(name))[2]
      AND p.user_id = auth.uid()
    )
    OR
    -- Subcontractors who bid on the job can view
    EXISTS (
      SELECT 1 FROM bids b
      JOIN profiles p ON b.subcontractor_id = p.id
      WHERE b.job_id::text = (storage.foldername(name))[2]
      AND p.user_id = auth.uid()
    )
  )
);

-- 4. Create secure SELECT policies for swms-documents
CREATE POLICY "Users can view relevant SWMS documents"
ON storage.objects FOR SELECT
USING (
  bucket_id = 'swms-documents' AND (
    -- File owner can view
    auth.uid()::text = (storage.foldername(name))[1]
    OR
    -- Builder can view SWMS from subcontractors on their jobs
    EXISTS (
      SELECT 1 FROM bids b
      JOIN jobs j ON j.id = b.job_id
      JOIN profiles p ON j.builder_id = p.id
      WHERE b.swms_url LIKE '%' || name
      AND p.user_id = auth.uid()
    )
  )
);

-- 5. Fix has_role function with input validation
CREATE OR REPLACE FUNCTION public.has_role(_user_id uuid, _role app_role)
RETURNS boolean
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path TO 'public'
AS $$
BEGIN
  -- Input validation: return false for NULL user_id
  IF _user_id IS NULL THEN
    RETURN false;
  END IF;
  
  -- Check if user has the specified role
  RETURN EXISTS (
    SELECT 1
    FROM public.user_roles
    WHERE user_id = _user_id
      AND role = _role
  );
END;
$$;

-- Add comment documenting the security model
COMMENT ON FUNCTION public.has_role(_user_id uuid, _role app_role) IS 
'Security function to check user roles. Uses SECURITY DEFINER to bypass RLS.
Input validation: Returns false for NULL user_id.
Used in RLS policies for role-based access control.';

-- 6. Add database constraints for input validation

-- Bid amount must be positive
ALTER TABLE bids ADD CONSTRAINT bid_amount_positive CHECK (amount > 0);

-- Estimated days must be positive when provided
ALTER TABLE bids ADD CONSTRAINT estimated_days_positive CHECK (estimated_days IS NULL OR estimated_days > 0);

-- Budget range must be valid (min <= max when both provided)
ALTER TABLE jobs ADD CONSTRAINT budget_range_valid CHECK (budget_min IS NULL OR budget_max IS NULL OR budget_min <= budget_max);

-- Date range must be valid (start <= end when both provided)
ALTER TABLE jobs ADD CONSTRAINT date_range_valid CHECK (start_date IS NULL OR end_date IS NULL OR start_date <= end_date);

-- Rating must be between 1 and 5
ALTER TABLE reviews ADD CONSTRAINT rating_range CHECK (rating >= 1 AND rating <= 5);