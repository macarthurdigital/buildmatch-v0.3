-- Create a secure RPC function for public site diary share access by token
CREATE OR REPLACE FUNCTION public.get_site_diary_share_by_token(p_share_token text)
RETURNS TABLE(
  id uuid,
  project_id uuid,
  start_date date,
  end_date date,
  client_name text,
  builder_id uuid
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path TO 'public'
AS $$
  SELECT s.id, s.project_id, s.start_date, s.end_date, s.client_name, s.builder_id
  FROM site_diary_shares s
  WHERE s.share_token = p_share_token
  LIMIT 1;
$$;
