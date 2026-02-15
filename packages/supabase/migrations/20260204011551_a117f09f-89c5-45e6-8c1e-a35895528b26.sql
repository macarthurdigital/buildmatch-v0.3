-- Calendar events table for custom user events
CREATE TABLE public.calendar_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  profile_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  job_id UUID REFERENCES public.jobs(id) ON DELETE SET NULL,
  project_id UUID REFERENCES public.builder_projects(id) ON DELETE SET NULL,
  title TEXT NOT NULL,
  description TEXT,
  location TEXT,
  event_date DATE NOT NULL,
  start_time TIME,
  end_time TIME,
  all_day BOOLEAN DEFAULT false,
  reminder_minutes INTEGER,
  event_type TEXT NOT NULL DEFAULT 'custom',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Site diary entries for builders
CREATE TABLE public.site_diary_entries (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  builder_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  project_id UUID NOT NULL REFERENCES public.builder_projects(id) ON DELETE CASCADE,
  entry_date DATE NOT NULL,
  weather_conditions TEXT,
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(project_id, entry_date)
);

-- Site diary attendees (who was on site)
CREATE TABLE public.site_diary_attendees (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  diary_entry_id UUID NOT NULL REFERENCES public.site_diary_entries(id) ON DELETE CASCADE,
  subcontractor_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  name TEXT,
  company TEXT,
  trade TEXT,
  notes TEXT,
  arrival_time TIME,
  departure_time TIME,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.calendar_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.site_diary_entries ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.site_diary_attendees ENABLE ROW LEVEL SECURITY;

-- Calendar events policies
CREATE POLICY "Users can view own calendar events"
ON public.calendar_events FOR SELECT
USING (profile_id = get_my_profile_id());

CREATE POLICY "Users can create own calendar events"
ON public.calendar_events FOR INSERT
WITH CHECK (profile_id = get_my_profile_id());

CREATE POLICY "Users can update own calendar events"
ON public.calendar_events FOR UPDATE
USING (profile_id = get_my_profile_id());

CREATE POLICY "Users can delete own calendar events"
ON public.calendar_events FOR DELETE
USING (profile_id = get_my_profile_id());

-- Site diary policies (builders only)
CREATE POLICY "Builders can view own site diary entries"
ON public.site_diary_entries FOR SELECT
USING (builder_id = get_my_profile_id());

CREATE POLICY "Builders can create site diary entries"
ON public.site_diary_entries FOR INSERT
WITH CHECK (builder_id = get_my_profile_id());

CREATE POLICY "Builders can update own site diary entries"
ON public.site_diary_entries FOR UPDATE
USING (builder_id = get_my_profile_id());

CREATE POLICY "Builders can delete own site diary entries"
ON public.site_diary_entries FOR DELETE
USING (builder_id = get_my_profile_id());

-- Site diary attendees policies
CREATE POLICY "Builders can view attendees for their diary entries"
ON public.site_diary_attendees FOR SELECT
USING (diary_entry_id IN (
  SELECT id FROM public.site_diary_entries WHERE builder_id = get_my_profile_id()
));

CREATE POLICY "Builders can add attendees to their diary entries"
ON public.site_diary_attendees FOR INSERT
WITH CHECK (diary_entry_id IN (
  SELECT id FROM public.site_diary_entries WHERE builder_id = get_my_profile_id()
));

CREATE POLICY "Builders can update attendees for their diary entries"
ON public.site_diary_attendees FOR UPDATE
USING (diary_entry_id IN (
  SELECT id FROM public.site_diary_entries WHERE builder_id = get_my_profile_id()
));

CREATE POLICY "Builders can delete attendees from their diary entries"
ON public.site_diary_attendees FOR DELETE
USING (diary_entry_id IN (
  SELECT id FROM public.site_diary_entries WHERE builder_id = get_my_profile_id()
));

-- Indexes for performance
CREATE INDEX idx_calendar_events_profile_date ON public.calendar_events(profile_id, event_date);
CREATE INDEX idx_site_diary_entries_builder_date ON public.site_diary_entries(builder_id, entry_date);
CREATE INDEX idx_site_diary_attendees_entry ON public.site_diary_attendees(diary_entry_id);