-- Create enum for user roles
CREATE TYPE public.user_role AS ENUM ('builder', 'subcontractor');

-- Create enum for job status
CREATE TYPE public.job_status AS ENUM ('open', 'in_progress', 'completed', 'cancelled');

-- Create enum for bid status
CREATE TYPE public.bid_status AS ENUM ('pending', 'accepted', 'rejected', 'withdrawn');

-- Create enum for trade types
CREATE TYPE public.trade_type AS ENUM (
  'electrician', 'plumber', 'carpenter', 'painter', 'tiler', 
  'roofer', 'landscaper', 'concreter', 'bricklayer', 'plasterer',
  'hvac', 'glazier', 'flooring', 'demolition', 'excavation', 'other'
);

-- Create profiles table
CREATE TABLE public.profiles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL UNIQUE,
  role user_role NOT NULL,
  full_name TEXT NOT NULL,
  email TEXT NOT NULL,
  phone TEXT,
  company_name TEXT,
  abn TEXT,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Create subcontractor_profiles table (additional details for subbies)
CREATE TABLE public.subcontractor_profiles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  profile_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE NOT NULL UNIQUE,
  trades trade_type[] NOT NULL DEFAULT '{}',
  service_areas TEXT[] DEFAULT '{}',
  license_number TEXT,
  insurance_provider TEXT,
  insurance_expiry DATE,
  bio TEXT,
  years_experience INTEGER,
  hourly_rate DECIMAL(10, 2),
  portfolio_images TEXT[] DEFAULT '{}',
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Create jobs table
CREATE TABLE public.jobs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  builder_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE NOT NULL,
  title TEXT NOT NULL,
  description TEXT NOT NULL,
  trade_type trade_type NOT NULL,
  location TEXT NOT NULL,
  suburb TEXT,
  state TEXT,
  budget_min DECIMAL(10, 2),
  budget_max DECIMAL(10, 2),
  start_date DATE,
  end_date DATE,
  status job_status NOT NULL DEFAULT 'open',
  site_access_details TEXT,
  insurance_required BOOLEAN DEFAULT false,
  images TEXT[] DEFAULT '{}',
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Create bids table
CREATE TABLE public.bids (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  job_id UUID REFERENCES public.jobs(id) ON DELETE CASCADE NOT NULL,
  subcontractor_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE NOT NULL,
  amount DECIMAL(10, 2) NOT NULL,
  message TEXT,
  estimated_days INTEGER,
  status bid_status NOT NULL DEFAULT 'pending',
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  UNIQUE(job_id, subcontractor_id)
);

-- Create reviews table
CREATE TABLE public.reviews (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  job_id UUID REFERENCES public.jobs(id) ON DELETE CASCADE NOT NULL,
  reviewer_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE NOT NULL,
  reviewee_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE NOT NULL,
  rating INTEGER NOT NULL CHECK (rating >= 1 AND rating <= 5),
  comment TEXT,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  UNIQUE(job_id, reviewer_id)
);

-- Enable RLS on all tables
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.subcontractor_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.jobs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.bids ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.reviews ENABLE ROW LEVEL SECURITY;

-- Profiles policies
CREATE POLICY "Users can view all profiles"
  ON public.profiles FOR SELECT
  TO authenticated
  USING (true);

CREATE POLICY "Users can update own profile"
  ON public.profiles FOR UPDATE
  TO authenticated
  USING (auth.uid() = user_id);

CREATE POLICY "Users can insert own profile"
  ON public.profiles FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

-- Subcontractor profiles policies
CREATE POLICY "Anyone can view subcontractor profiles"
  ON public.subcontractor_profiles FOR SELECT
  TO authenticated
  USING (true);

CREATE POLICY "Subcontractors can update own profile"
  ON public.subcontractor_profiles FOR UPDATE
  TO authenticated
  USING (profile_id IN (SELECT id FROM profiles WHERE user_id = auth.uid()));

CREATE POLICY "Subcontractors can insert own profile"
  ON public.subcontractor_profiles FOR INSERT
  TO authenticated
  WITH CHECK (profile_id IN (SELECT id FROM profiles WHERE user_id = auth.uid()));

-- Jobs policies
CREATE POLICY "Anyone authenticated can view open jobs"
  ON public.jobs FOR SELECT
  TO authenticated
  USING (true);

CREATE POLICY "Builders can insert jobs"
  ON public.jobs FOR INSERT
  TO authenticated
  WITH CHECK (builder_id IN (SELECT id FROM profiles WHERE user_id = auth.uid() AND role = 'builder'));

CREATE POLICY "Builders can update own jobs"
  ON public.jobs FOR UPDATE
  TO authenticated
  USING (builder_id IN (SELECT id FROM profiles WHERE user_id = auth.uid()));

CREATE POLICY "Builders can delete own jobs"
  ON public.jobs FOR DELETE
  TO authenticated
  USING (builder_id IN (SELECT id FROM profiles WHERE user_id = auth.uid()));

-- Bids policies
CREATE POLICY "Subcontractors can view own bids"
  ON public.bids FOR SELECT
  TO authenticated
  USING (
    subcontractor_id IN (SELECT id FROM profiles WHERE user_id = auth.uid())
    OR job_id IN (SELECT id FROM jobs WHERE builder_id IN (SELECT id FROM profiles WHERE user_id = auth.uid()))
  );

CREATE POLICY "Subcontractors can insert bids"
  ON public.bids FOR INSERT
  TO authenticated
  WITH CHECK (subcontractor_id IN (SELECT id FROM profiles WHERE user_id = auth.uid() AND role = 'subcontractor'));

CREATE POLICY "Subcontractors can update own bids"
  ON public.bids FOR UPDATE
  TO authenticated
  USING (subcontractor_id IN (SELECT id FROM profiles WHERE user_id = auth.uid()));

CREATE POLICY "Builders can update bids on their jobs"
  ON public.bids FOR UPDATE
  TO authenticated
  USING (job_id IN (SELECT id FROM jobs WHERE builder_id IN (SELECT id FROM profiles WHERE user_id = auth.uid())));

-- Reviews policies
CREATE POLICY "Anyone can view reviews"
  ON public.reviews FOR SELECT
  TO authenticated
  USING (true);

CREATE POLICY "Users can insert reviews for completed jobs they're part of"
  ON public.reviews FOR INSERT
  TO authenticated
  WITH CHECK (
    reviewer_id IN (SELECT id FROM profiles WHERE user_id = auth.uid())
    AND job_id IN (
      SELECT id FROM jobs WHERE status = 'completed' AND (
        builder_id IN (SELECT id FROM profiles WHERE user_id = auth.uid())
        OR id IN (SELECT job_id FROM bids WHERE subcontractor_id IN (SELECT id FROM profiles WHERE user_id = auth.uid()) AND status = 'accepted')
      )
    )
  );

-- Create function to update timestamps
CREATE OR REPLACE FUNCTION public.update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SET search_path = public;

-- Create triggers for automatic timestamp updates
CREATE TRIGGER update_profiles_updated_at
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_subcontractor_profiles_updated_at
  BEFORE UPDATE ON public.subcontractor_profiles
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_jobs_updated_at
  BEFORE UPDATE ON public.jobs
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();