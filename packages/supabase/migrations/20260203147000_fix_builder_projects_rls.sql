-- Fix RLS policies for builder_projects table
-- Update policies to work with auth.uid() and support both anon and authenticated roles

-- Drop existing policies
DROP POLICY IF EXISTS "Builders can view own projects" ON public.builder_projects;
DROP POLICY IF EXISTS "Builders can create own projects" ON public.builder_projects;
DROP POLICY IF EXISTS "Builders can update own projects" ON public.builder_projects;
DROP POLICY IF EXISTS "Builders can delete own projects" ON public.builder_projects;

-- Builders can view their own projects (builder_id references profiles.id, check via profiles.user_id)
CREATE POLICY "Builders view own projects"
ON public.builder_projects FOR SELECT
TO anon, authenticated
USING (
    EXISTS (
        SELECT 1 FROM public.profiles
        WHERE profiles.id = builder_projects.builder_id
        AND profiles.user_id = auth.uid()
    )
);

-- Builders can create their own projects
CREATE POLICY "Builders create own projects"
ON public.builder_projects FOR INSERT
TO anon, authenticated
WITH CHECK (
    EXISTS (
        SELECT 1 FROM public.profiles
        WHERE profiles.id = builder_projects.builder_id
        AND profiles.user_id = auth.uid()
    )
);

-- Builders can update their own projects
CREATE POLICY "Builders update own projects"
ON public.builder_projects FOR UPDATE
TO anon, authenticated
USING (
    EXISTS (
        SELECT 1 FROM public.profiles
        WHERE profiles.id = builder_projects.builder_id
        AND profiles.user_id = auth.uid()
    )
)
WITH CHECK (
    EXISTS (
        SELECT 1 FROM public.profiles
        WHERE profiles.id = builder_projects.builder_id
        AND profiles.user_id = auth.uid()
    )
);

-- Builders can delete their own projects (only if no jobs reference it)
CREATE POLICY "Builders delete own projects"
ON public.builder_projects FOR DELETE
TO anon, authenticated
USING (
    EXISTS (
        SELECT 1 FROM public.profiles
        WHERE profiles.id = builder_projects.builder_id
        AND profiles.user_id = auth.uid()
    )
    AND NOT EXISTS (
        SELECT 1 FROM public.jobs
        WHERE jobs.project_id = builder_projects.id
    )
);
