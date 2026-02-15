-- Add photos column to site_diary_entries
ALTER TABLE public.site_diary_entries 
ADD COLUMN IF NOT EXISTS photos text[] DEFAULT '{}'::text[];

-- Create storage bucket for site diary photos
INSERT INTO storage.buckets (id, name, public)
VALUES ('site-diary-photos', 'site-diary-photos', true)
ON CONFLICT (id) DO NOTHING;

-- Storage policies for site diary photos bucket
CREATE POLICY "Builders can upload site diary photos"
ON storage.objects FOR INSERT
WITH CHECK (
  bucket_id = 'site-diary-photos' 
  AND auth.uid() IS NOT NULL
);

CREATE POLICY "Builders can update site diary photos"
ON storage.objects FOR UPDATE
USING (
  bucket_id = 'site-diary-photos' 
  AND auth.uid() IS NOT NULL
);

CREATE POLICY "Builders can delete site diary photos"
ON storage.objects FOR DELETE
USING (
  bucket_id = 'site-diary-photos' 
  AND auth.uid() IS NOT NULL
);

CREATE POLICY "Anyone can view site diary photos"
ON storage.objects FOR SELECT
USING (bucket_id = 'site-diary-photos');

-- Create site diary shares table for sharing with clients
CREATE TABLE public.site_diary_shares (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id uuid NOT NULL REFERENCES public.builder_projects(id) ON DELETE CASCADE,
  builder_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  start_date date NOT NULL,
  end_date date NOT NULL,
  share_token text NOT NULL UNIQUE DEFAULT (md5(random()::text || clock_timestamp()::text) || md5(random()::text || clock_timestamp()::text)),
  client_name text,
  client_email text,
  created_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz,
  CONSTRAINT valid_date_range CHECK (end_date >= start_date)
);

-- Enable RLS on site_diary_shares
ALTER TABLE public.site_diary_shares ENABLE ROW LEVEL SECURITY;

-- Builders can manage their own shares
CREATE POLICY "Builders can create site diary shares"
ON public.site_diary_shares FOR INSERT
WITH CHECK (builder_id = get_my_profile_id());

CREATE POLICY "Builders can view own site diary shares"
ON public.site_diary_shares FOR SELECT
USING (builder_id = get_my_profile_id());

CREATE POLICY "Builders can delete own site diary shares"
ON public.site_diary_shares FOR DELETE
USING (builder_id = get_my_profile_id());

-- Create index for share token lookup
CREATE INDEX idx_site_diary_shares_token ON public.site_diary_shares(share_token);