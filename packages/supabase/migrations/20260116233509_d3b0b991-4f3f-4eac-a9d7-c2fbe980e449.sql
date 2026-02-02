-- Add new trade types for Venetian Plaster and Micro Cement
ALTER TYPE trade_type ADD VALUE IF NOT EXISTS 'venetian_plaster' BEFORE 'electrician';
ALTER TYPE trade_type ADD VALUE IF NOT EXISTS 'micro_cement' BEFORE 'electrician';

-- Create review_categories table for category-based ratings
CREATE TABLE public.review_categories (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  review_id uuid NOT NULL REFERENCES reviews(id) ON DELETE CASCADE,
  category text NOT NULL,
  rating integer NOT NULL CHECK (rating >= 1 AND rating <= 5),
  created_at timestamp with time zone NOT NULL DEFAULT now()
);

-- Enable RLS on review_categories
ALTER TABLE public.review_categories ENABLE ROW LEVEL SECURITY;

-- RLS policies for review_categories
CREATE POLICY "Anyone can view review categories"
ON public.review_categories FOR SELECT
USING (true);

CREATE POLICY "Users can insert review categories with their reviews"
ON public.review_categories FOR INSERT
WITH CHECK (
  review_id IN (
    SELECT id FROM reviews WHERE reviewer_id IN (
      SELECT id FROM profiles WHERE user_id = auth.uid()
    )
  )
);

-- Add columns to reviews table for blind reveal system
ALTER TABLE public.reviews 
ADD COLUMN IF NOT EXISTS is_visible boolean NOT NULL DEFAULT false,
ADD COLUMN IF NOT EXISTS weighted_score numeric,
ADD COLUMN IF NOT EXISTS overall_rating integer CHECK (overall_rating >= 1 AND overall_rating <= 5),
ADD COLUMN IF NOT EXISTS reveal_at timestamp with time zone;

-- Create user_badges table
CREATE TABLE public.user_badges (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  profile_id uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  badge_type text NOT NULL,
  awarded_at timestamp with time zone NOT NULL DEFAULT now(),
  expires_at timestamp with time zone,
  UNIQUE(profile_id, badge_type)
);

-- Enable RLS on user_badges
ALTER TABLE public.user_badges ENABLE ROW LEVEL SECURITY;

-- RLS policies for user_badges
CREATE POLICY "Anyone can view badges"
ON public.user_badges FOR SELECT
USING (true);

CREATE POLICY "System can manage badges"
ON public.user_badges FOR ALL
USING (has_role(auth.uid(), 'admin'::app_role))
WITH CHECK (has_role(auth.uid(), 'admin'::app_role));

-- Add street_name column to jobs table for address display
ALTER TABLE public.jobs
ADD COLUMN IF NOT EXISTS street_name text;

-- Create function to check and reveal reviews when both parties have submitted
CREATE OR REPLACE FUNCTION public.check_and_reveal_reviews()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  v_job_id uuid;
  v_builder_id uuid;
  v_subcontractor_id uuid;
  v_builder_review_exists boolean;
  v_subcontractor_review_exists boolean;
BEGIN
  v_job_id := NEW.job_id;
  
  -- Get job builder and accepted subcontractor
  SELECT j.builder_id INTO v_builder_id
  FROM jobs j WHERE j.id = v_job_id;
  
  SELECT b.subcontractor_id INTO v_subcontractor_id
  FROM bids b WHERE b.job_id = v_job_id AND b.status = 'accepted' LIMIT 1;
  
  IF v_builder_id IS NULL OR v_subcontractor_id IS NULL THEN
    RETURN NEW;
  END IF;
  
  -- Check if both reviews exist for this job
  SELECT EXISTS(
    SELECT 1 FROM reviews WHERE job_id = v_job_id AND reviewer_id = v_builder_id
  ) INTO v_builder_review_exists;
  
  SELECT EXISTS(
    SELECT 1 FROM reviews WHERE job_id = v_job_id AND reviewer_id = v_subcontractor_id
  ) INTO v_subcontractor_review_exists;
  
  -- If both reviews exist, reveal them
  IF v_builder_review_exists AND v_subcontractor_review_exists THEN
    UPDATE reviews SET is_visible = true WHERE job_id = v_job_id;
  END IF;
  
  RETURN NEW;
END;
$$;

-- Create trigger to check and reveal reviews
DROP TRIGGER IF EXISTS trigger_check_reveal_reviews ON reviews;
CREATE TRIGGER trigger_check_reveal_reviews
AFTER INSERT ON reviews
FOR EACH ROW
EXECUTE FUNCTION check_and_reveal_reviews();

-- Create function to calculate weighted score
CREATE OR REPLACE FUNCTION public.calculate_review_weighted_score()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  v_reviewer_role user_role;
  v_categories jsonb;
  v_weighted_total numeric := 0;
  v_total_weight numeric := 0;
  v_category record;
BEGIN
  -- Get reviewer role
  SELECT role INTO v_reviewer_role
  FROM profiles WHERE id = NEW.reviewer_id;
  
  -- Calculate weighted score based on role
  -- Builder reviewing subbie: Work quality weighted heavier
  -- Subbie reviewing builder: Payment reliability weighted heavier
  FOR v_category IN 
    SELECT category, rating FROM review_categories WHERE review_id = NEW.id
  LOOP
    IF v_reviewer_role = 'builder' THEN
      -- Builder reviewing subcontractor
      CASE v_category.category
        WHEN 'job_quality' THEN
          v_weighted_total := v_weighted_total + (v_category.rating * 1.5);
          v_total_weight := v_total_weight + 1.5;
        WHEN 'cleanliness' THEN
          v_weighted_total := v_weighted_total + (v_category.rating * 1.0);
          v_total_weight := v_total_weight + 1.0;
        WHEN 'reliability_timeliness' THEN
          v_weighted_total := v_weighted_total + (v_category.rating * 1.2);
          v_total_weight := v_total_weight + 1.2;
        WHEN 'communication' THEN
          v_weighted_total := v_weighted_total + (v_category.rating * 1.0);
          v_total_weight := v_total_weight + 1.0;
        ELSE
          v_weighted_total := v_weighted_total + (v_category.rating * 1.0);
          v_total_weight := v_total_weight + 1.0;
      END CASE;
    ELSE
      -- Subcontractor reviewing builder
      CASE v_category.category
        WHEN 'payment_reliability' THEN
          v_weighted_total := v_weighted_total + (v_category.rating * 1.5);
          v_total_weight := v_total_weight + 1.5;
        WHEN 'job_clarity' THEN
          v_weighted_total := v_weighted_total + (v_category.rating * 1.0);
          v_total_weight := v_total_weight + 1.0;
        WHEN 'communication' THEN
          v_weighted_total := v_weighted_total + (v_category.rating * 1.2);
          v_total_weight := v_total_weight + 1.2;
        WHEN 'site_readiness' THEN
          v_weighted_total := v_weighted_total + (v_category.rating * 1.0);
          v_total_weight := v_total_weight + 1.0;
        ELSE
          v_weighted_total := v_weighted_total + (v_category.rating * 1.0);
          v_total_weight := v_total_weight + 1.0;
      END CASE;
    END IF;
  END LOOP;
  
  -- Update the weighted score
  IF v_total_weight > 0 THEN
    UPDATE reviews SET weighted_score = v_weighted_total / v_total_weight WHERE id = NEW.id;
  END IF;
  
  RETURN NEW;
END;
$$;

-- Create function to check if review can be submitted (only after payment)
CREATE OR REPLACE FUNCTION public.can_submit_review(p_job_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path TO 'public'
AS $$
  SELECT EXISTS(
    SELECT 1 FROM job_milestones 
    WHERE job_id = p_job_id 
    AND status = 'paid'
  ) OR EXISTS(
    SELECT 1 FROM jobs 
    WHERE id = p_job_id 
    AND status = 'completed'
  );
$$;

-- Add realtime for reviews visibility updates
ALTER PUBLICATION supabase_realtime ADD TABLE public.reviews;