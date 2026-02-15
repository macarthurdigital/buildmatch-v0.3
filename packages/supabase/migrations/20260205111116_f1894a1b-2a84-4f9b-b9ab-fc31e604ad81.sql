-- Fix site_diary_entries security issue
-- The has_valid_site_diary_share function was incorrectly allowing access 
-- to anyone when ANY share exists for a project. 

-- Step 1: Drop the flawed policies FIRST
DROP POLICY IF EXISTS "Entries viewable for projects with shares" ON public.site_diary_entries;
DROP POLICY IF EXISTS "Attendees viewable for projects with shares" ON public.site_diary_attendees;

-- Step 2: Drop the flawed helper function
DROP FUNCTION IF EXISTS public.has_valid_site_diary_share(uuid);

-- Site diary entries are now ONLY viewable by:
-- 1. The builder who owns them (via existing RLS policy)
-- 2. Via secure RPC function for public share page (validates token server-side)

-- Create a SECURITY DEFINER function for public share page access
-- This validates the share token server-side and returns the diary entries
CREATE OR REPLACE FUNCTION public.get_site_diary_entries_by_share_token(p_share_token text)
RETURNS TABLE (
  id uuid,
  builder_id uuid,
  project_id uuid,
  entry_date date,
  weather_conditions text,
  notes text,
  photos text[],
  created_at timestamptz,
  updated_at timestamptz
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT 
    e.id,
    e.builder_id,
    e.project_id,
    e.entry_date,
    e.weather_conditions,
    e.notes,
    e.photos,
    e.created_at,
    e.updated_at
  FROM site_diary_entries e
  JOIN site_diary_shares s ON s.project_id = e.project_id
  WHERE s.share_token = p_share_token
    AND (s.expires_at IS NULL OR s.expires_at > now());
$$;

-- Create a SECURITY DEFINER function for public share page attendees access
CREATE OR REPLACE FUNCTION public.get_site_diary_attendees_by_share_token(p_share_token text)
RETURNS TABLE (
  id uuid,
  diary_entry_id uuid,
  subcontractor_id uuid,
  name text,
  company text,
  trade text,
  notes text,
  arrival_time time,
  departure_time time,
  created_at timestamptz
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT 
    a.id,
    a.diary_entry_id,
    a.subcontractor_id,
    a.name,
    a.company,
    a.trade,
    a.notes,
    a.arrival_time,
    a.departure_time,
    a.created_at
  FROM site_diary_attendees a
  JOIN site_diary_entries e ON e.id = a.diary_entry_id
  JOIN site_diary_shares s ON s.project_id = e.project_id
  WHERE s.share_token = p_share_token
    AND (s.expires_at IS NULL OR s.expires_at > now());
$$;

-- Helper to get share info for public page
CREATE OR REPLACE FUNCTION public.get_site_diary_share_info(p_share_token text)
RETURNS TABLE (
  project_id uuid,
  project_name text,
  builder_name text,
  company_name text
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT 
    s.project_id,
    bp.name as project_name,
    p.full_name as builder_name,
    p.company_name
  FROM site_diary_shares s
  JOIN builder_projects bp ON bp.id = s.project_id
  JOIN profiles p ON p.id = s.builder_id
  WHERE s.share_token = p_share_token
    AND (s.expires_at IS NULL OR s.expires_at > now());
$$;