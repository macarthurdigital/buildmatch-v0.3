-- Fix: Restrict subcontractor_profiles visibility to approved profiles only
-- Use has_role function which already exists for admin checks

-- Only show approved subcontractor profiles to authenticated users
CREATE POLICY "Anyone can view approved subcontractor profiles"
  ON public.subcontractor_profiles FOR SELECT
  TO authenticated
  USING (application_status = 'approved');

-- Subcontractors can always view their own profile (any status)
CREATE POLICY "Subcontractors can view own profile"
  ON public.subcontractor_profiles FOR SELECT
  TO authenticated
  USING (profile_id IN (SELECT id FROM profiles WHERE user_id = auth.uid()));

-- Admins can view all profiles for application review (using existing has_role function)
CREATE POLICY "Admins can view all subcontractor profiles"
  ON public.subcontractor_profiles FOR SELECT
  TO authenticated
  USING (has_role(auth.uid(), 'admin'));