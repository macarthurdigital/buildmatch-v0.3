-- Fix 403 when accessing preferred_contacts (GET /rest/v1/preferred_contacts)
-- RLS policies exist; authenticated and anon roles need table-level GRANTs

GRANT SELECT, INSERT, UPDATE, DELETE ON public.preferred_contacts TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.preferred_contacts TO anon;

-- Fix RLS policy - builder_id and subcontractor_id reference profiles.id, not auth.uid()
DROP POLICY IF EXISTS "View own preferred contacts" ON public.preferred_contacts;
DROP POLICY IF EXISTS "Insert preferred contacts" ON public.preferred_contacts;
DROP POLICY IF EXISTS "Builders insert preferred contacts" ON public.preferred_contacts;
DROP POLICY IF EXISTS "Subcontractors insert preferred contacts" ON public.preferred_contacts;
DROP POLICY IF EXISTS "Builders can delete preferred contacts" ON public.preferred_contacts;
DROP POLICY IF EXISTS "Builders delete own preferred contacts" ON public.preferred_contacts;
DROP POLICY IF EXISTS "Subcontractors delete own preferred contacts" ON public.preferred_contacts;

-- Users can view their own preferred contacts (as builder or subcontractor)
CREATE POLICY "View own preferred contacts"
ON public.preferred_contacts FOR SELECT
TO anon, authenticated
USING (
    EXISTS (
        SELECT 1 FROM public.profiles
        WHERE profiles.user_id = auth.uid()
        AND (profiles.id = preferred_contacts.builder_id OR profiles.id = preferred_contacts.subcontractor_id)
    )
);

-- Builders can insert preferred contacts (adding subcontractors)
CREATE POLICY "Builders insert preferred contacts"
ON public.preferred_contacts FOR INSERT
TO anon, authenticated
WITH CHECK (
    EXISTS (
        SELECT 1 FROM public.profiles
        WHERE profiles.user_id = auth.uid()
        AND profiles.id = preferred_contacts.builder_id
        AND profiles.role = 'builder'
    )
);

-- Subcontractors can insert preferred contacts (adding builders)
CREATE POLICY "Subcontractors insert preferred contacts"
ON public.preferred_contacts FOR INSERT
TO anon, authenticated
WITH CHECK (
    EXISTS (
        SELECT 1 FROM public.profiles
        WHERE profiles.user_id = auth.uid()
        AND profiles.id = preferred_contacts.subcontractor_id
        AND profiles.role = 'subcontractor'
    )
);

-- Builders can delete their own preferred contacts
CREATE POLICY "Builders delete own preferred contacts"
ON public.preferred_contacts FOR DELETE
TO anon, authenticated
USING (
    EXISTS (
        SELECT 1 FROM public.profiles
        WHERE profiles.user_id = auth.uid()
        AND profiles.id = preferred_contacts.builder_id
    )
);

-- Subcontractors can delete their own preferred contacts
CREATE POLICY "Subcontractors delete own preferred contacts"
ON public.preferred_contacts FOR DELETE
TO anon, authenticated
USING (
    EXISTS (
        SELECT 1 FROM public.profiles
        WHERE profiles.user_id = auth.uid()
        AND profiles.id = preferred_contacts.subcontractor_id
    )
);
