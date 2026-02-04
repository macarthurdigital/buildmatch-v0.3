-- Fix 403 when accessing referrals (GET /rest/v1/referrals)
-- RLS policies exist; authenticated and anon roles need table-level GRANTs

GRANT SELECT, INSERT, UPDATE, DELETE ON public.referrals TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.referrals TO anon;

-- The RLS policy in 20260203145000_fix_all_rls_policies.sql is already correct
-- It uses EXISTS with profiles subquery to check referrer_id and referee_id
-- No need to recreate it, but ensure it's using TO anon, authenticated

-- Verify the policy exists and is correct (it should already be there from 20260203145000)
-- If it doesn't exist, create it
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_policies 
        WHERE schemaname = 'public' 
        AND tablename = 'referrals' 
        AND policyname = 'View own referrals'
    ) THEN
        CREATE POLICY "View own referrals"
        ON public.referrals FOR SELECT
        TO anon, authenticated
        USING (
            EXISTS (
                SELECT 1 FROM public.profiles
                WHERE profiles.user_id = auth.uid()
                AND (profiles.id = referrals.referrer_id OR profiles.id = referrals.referee_id)
            )
        );
    END IF;
END $$;
