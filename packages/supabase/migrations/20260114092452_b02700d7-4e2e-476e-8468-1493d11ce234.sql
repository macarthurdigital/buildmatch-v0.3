-- Allow admins to update subcontractor profiles (for approving/rejecting applications)
CREATE POLICY "Admins can update subcontractor profiles"
  ON public.subcontractor_profiles FOR UPDATE
  TO authenticated
  USING (has_role(auth.uid(), 'admin'))
  WITH CHECK (has_role(auth.uid(), 'admin'));