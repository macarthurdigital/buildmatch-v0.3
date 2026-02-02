-- Fix security linter: ensure public views run with invoker privileges
ALTER VIEW public.jobs_public SET (security_invoker = on);
