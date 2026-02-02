-- Fix 403 "permission denied" after login for profiles, notifications, support_tickets
-- 1. Grant table-level privileges to authenticated
-- 2. Ensure profiles SELECT policy for authenticated
-- 3. Notifications: policies using user_id = auth.uid() only (no profiles subquery), TO authenticated
-- 4. Support tickets: user policies recreated with TO authenticated

-- 1. Ensure authenticated role can perform required operations (fixes 403 if grants were missing)
GRANT SELECT ON public.profiles TO authenticated;
GRANT SELECT, UPDATE ON public.notifications TO authenticated;
GRANT SELECT, INSERT, UPDATE ON public.support_tickets TO authenticated;

-- 2. Profiles – ensure SELECT for authenticated (idempotent)
DROP POLICY IF EXISTS "Users can view own profile only" ON public.profiles;
DROP POLICY IF EXISTS "Authenticated users can view own profile" ON public.profiles;
CREATE POLICY "Authenticated users can view own profile"
  ON public.profiles FOR SELECT
  TO authenticated
  USING (user_id = auth.uid());

-- 3. Notifications – remove dependency on profiles; use user_id = auth.uid() only, TO authenticated
DROP POLICY IF EXISTS "Users can view own notifications" ON public.notifications;
DROP POLICY IF EXISTS "Users can update own notifications" ON public.notifications;
DROP POLICY IF EXISTS "Authenticated users can view own notifications" ON public.notifications;
DROP POLICY IF EXISTS "Authenticated users can update own notifications" ON public.notifications;
CREATE POLICY "Authenticated users can view own notifications"
  ON public.notifications FOR SELECT
  TO authenticated
  USING (user_id = auth.uid());
CREATE POLICY "Authenticated users can update own notifications"
  ON public.notifications FOR UPDATE
  TO authenticated
  USING (user_id = auth.uid());

-- 4. Support tickets – user policies with explicit TO authenticated (idempotent: drop then create)
DROP POLICY IF EXISTS "Users can view their own support tickets" ON public.support_tickets;
DROP POLICY IF EXISTS "Users can update their own support tickets" ON public.support_tickets;
CREATE POLICY "Users can view their own support tickets"
  ON public.support_tickets FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);
CREATE POLICY "Users can update their own support tickets"
  ON public.support_tickets FOR UPDATE
  TO authenticated
  USING (auth.uid() = user_id);
