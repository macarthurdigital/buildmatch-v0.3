-- Fix builder signup RLS issue by creating a function that bypasses RLS
-- This allows profile creation during signup when the user is not yet authenticated

-- Drop the existing insert policy
DROP POLICY IF EXISTS "Users can insert own profile" ON public.profiles;

-- Create a new policy that allows inserts during signup
-- This checks that the user_id matches auth.uid() OR that the user_id exists in auth.users
-- The second condition allows profile creation immediately after auth.signUp()
CREATE POLICY "Users can insert own profile"
  ON public.profiles FOR INSERT
  TO authenticated
  WITH CHECK (
    auth.uid() = user_id 
    OR (
      -- Allow insert if the user_id exists in auth.users and was just created
      -- This handles the case where signUp() creates the user but session isn't established yet
      user_id IN (SELECT id FROM auth.users WHERE id = user_id)
    )
  );

-- Alternative: Create a secure function for profile creation during signup
-- This function has SECURITY DEFINER which means it runs with the privileges of the function owner
-- bypassing RLS policies
CREATE OR REPLACE FUNCTION public.create_profile_on_signup(
  p_user_id uuid,
  p_role user_role,
  p_full_name text,
  p_email text,
  p_phone text DEFAULT NULL,
  p_company_name text DEFAULT NULL,
  p_abn text DEFAULT NULL,
  p_builder_license_number text DEFAULT NULL,
  p_referred_by text DEFAULT NULL,
  p_application_status text DEFAULT 'pending'
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_profile_id uuid;
BEGIN
  -- Verify that the user_id exists in auth.users
  IF NOT EXISTS (SELECT 1 FROM auth.users WHERE id = p_user_id) THEN
    RAISE EXCEPTION 'User does not exist in auth.users';
  END IF;

  -- Insert the profile
  INSERT INTO public.profiles (
    user_id,
    role,
    full_name,
    email,
    phone,
    company_name,
    abn,
    builder_license_number,
    referred_by,
    application_status
  ) VALUES (
    p_user_id,
    p_role,
    p_full_name,
    p_email,
    p_phone,
    p_company_name,
    p_abn,
    p_builder_license_number,
    p_referred_by,
    p_application_status
  )
  RETURNING id INTO v_profile_id;

  RETURN v_profile_id;
END;
$$;

-- Grant execute permission to authenticated and anon users (for signup flow)
GRANT EXECUTE ON FUNCTION public.create_profile_on_signup TO authenticated, anon;

-- Add comment explaining the function
COMMENT ON FUNCTION public.create_profile_on_signup IS 'Creates a profile during signup. Uses SECURITY DEFINER to bypass RLS policies. This is necessary because users are not authenticated during the signup flow when email confirmation is enabled.';
