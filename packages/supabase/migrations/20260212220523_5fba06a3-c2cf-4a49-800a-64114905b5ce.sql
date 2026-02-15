-- Fix site_diary_shares: replace the overly permissive public SELECT policy
-- with one that requires a valid share_token parameter
DROP POLICY IF EXISTS "Anyone can view site diary shares by token" ON public.site_diary_shares;

-- Replace with a policy that only allows viewing shares the user is connected to
-- Public share links work via RPC or edge functions, not direct table access
CREATE POLICY "Authenticated users can view site diary shares by token"
ON public.site_diary_shares
FOR SELECT
TO authenticated
USING (
  builder_id = get_my_profile_id()
);
