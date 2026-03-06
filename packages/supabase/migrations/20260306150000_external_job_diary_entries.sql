-- External job site diary entries (subcontractor-owned, per external job)
-- Photos stored in existing external-job-files bucket: {profile_id}/{job_id}/diary/{filename}

CREATE TABLE public.external_job_diary_entries (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  external_job_id UUID NOT NULL REFERENCES public.external_jobs(id) ON DELETE CASCADE,
  subcontractor_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  entry_date DATE NOT NULL,
  notes TEXT,
  weather_conditions TEXT,
  photos TEXT[] DEFAULT '{}',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.external_job_diary_entries ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Subcontractors can manage own external job diary entries"
  ON public.external_job_diary_entries FOR ALL
  USING (subcontractor_id = public.get_my_profile_id())
  WITH CHECK (subcontractor_id = public.get_my_profile_id());

CREATE TRIGGER update_external_job_diary_entries_updated_at
  BEFORE UPDATE ON public.external_job_diary_entries
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE INDEX idx_external_job_diary_entries_external_job_id ON public.external_job_diary_entries(external_job_id);
CREATE INDEX idx_external_job_diary_entries_entry_date ON public.external_job_diary_entries(entry_date);
CREATE INDEX idx_external_job_diary_entries_subcontractor_id ON public.external_job_diary_entries(subcontractor_id);
