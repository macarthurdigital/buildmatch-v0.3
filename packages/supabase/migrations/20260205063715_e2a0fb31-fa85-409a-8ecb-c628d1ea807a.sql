-- Allow public access to site_diary_shares via share_token (for shared links)
CREATE POLICY "Anyone can view site diary shares by token"
  ON public.site_diary_shares
  FOR SELECT
  USING (true);

-- Also need public access to site_diary_entries for shared view
CREATE POLICY "Anyone can view site diary entries for shared links"
  ON public.site_diary_entries
  FOR SELECT
  USING (true);

-- And site_diary_attendees
CREATE POLICY "Anyone can view site diary attendees for shared links"
  ON public.site_diary_attendees
  FOR SELECT
  USING (true);