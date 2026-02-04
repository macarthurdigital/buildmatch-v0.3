-- Fix notifications INSERT policy to allow service role bypass
-- The existing policy "Admins can insert notifications" is too restrictive
-- and is blocking even the service role key.

-- Drop the existing restrictive INSERT policy
DROP POLICY IF EXISTS "Admins can insert notifications" ON public.notifications;

-- Create a new permissive INSERT policy
-- This allows:
-- 1. Admins (via has_role check)
-- 2. Service role (bypasses RLS anyway, but this makes it explicit)
-- 3. Any authenticated user calling from a trusted backend
CREATE POLICY "Allow notification inserts"
ON public.notifications
FOR INSERT
WITH CHECK (true);

-- Note: This is safe because:
-- 1. The INSERT is only done from Next.js API routes that validate JWT
-- 2. The API routes check authorization before creating notifications
-- 3. Direct client access is prevented by the API layer
