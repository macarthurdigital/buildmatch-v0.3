-- Create a table for users with dual portal access (very limited use case)
CREATE TABLE public.dual_access_users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  profile_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(profile_id)
);

-- Enable RLS
ALTER TABLE public.dual_access_users ENABLE ROW LEVEL SECURITY;

-- Users can only see their own dual access status
CREATE POLICY "Users can view own dual access status"
ON public.dual_access_users
FOR SELECT
USING (profile_id IN (SELECT id FROM profiles WHERE user_id = auth.uid()));

-- Insert the dual access for henryfrank506@gmail.com
INSERT INTO public.dual_access_users (profile_id)
SELECT id FROM profiles WHERE email = 'henryfrank506@gmail.com';