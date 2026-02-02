-- Function to calculate a builder's payment rating for a specific job
-- Returns star rating based on average days to pay across all milestones/time logs
CREATE OR REPLACE FUNCTION public.calculate_builder_payment_rating_for_job(p_job_id uuid, p_builder_profile_id uuid)
RETURNS numeric
LANGUAGE plpgsql
STABLE SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  v_total_days numeric := 0;
  v_count integer := 0;
  v_avg_days numeric;
  v_rating numeric;
  rec record;
BEGIN
  -- Get milestone payment times
  FOR rec IN 
    SELECT 
      GREATEST(0, EXTRACT(EPOCH FROM (COALESCE(jm.paid_at, jm.approved_at) - jm.requested_at)) / 86400) as days_to_pay
    FROM job_milestones jm
    WHERE jm.job_id = p_job_id
      AND jm.status = 'paid'
      AND jm.requested_at IS NOT NULL
      AND (jm.paid_at IS NOT NULL OR jm.approved_at IS NOT NULL)
  LOOP
    v_total_days := v_total_days + rec.days_to_pay;
    v_count := v_count + 1;
  END LOOP;

  -- Get time log approval times
  FOR rec IN 
    SELECT 
      GREATEST(0, EXTRACT(EPOCH FROM (tl.approved_at - tl.created_at)) / 86400) as days_to_pay
    FROM time_logs tl
    JOIN jobs j ON j.id = tl.job_id
    WHERE tl.job_id = p_job_id
      AND tl.status = 'approved'
      AND tl.approved_at IS NOT NULL
  LOOP
    v_total_days := v_total_days + rec.days_to_pay;
    v_count := v_count + 1;
  END LOOP;

  -- If no payment data, return NULL (will show "No data" in UI)
  IF v_count = 0 THEN
    RETURN NULL;
  END IF;

  v_avg_days := v_total_days / v_count;

  -- Calculate rating based on average days
  -- <=7 days = 5 stars, 7-14 = 4 stars, 14-30 = 3 stars, >30 = 2 stars
  v_rating := CASE
    WHEN v_avg_days <= 7 THEN 5
    WHEN v_avg_days <= 14 THEN 4
    WHEN v_avg_days <= 30 THEN 3
    ELSE 2
  END;

  RETURN v_rating;
END;
$$;

-- Function to get a builder's overall payment rating across all jobs
CREATE OR REPLACE FUNCTION public.get_builder_payment_rating(p_builder_profile_id uuid)
RETURNS TABLE(avg_rating numeric, total_payments integer, avg_days_to_pay numeric)
LANGUAGE plpgsql
STABLE SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  v_total_days numeric := 0;
  v_count integer := 0;
  rec record;
BEGIN
  -- Get all milestone payment times for this builder's jobs
  FOR rec IN 
    SELECT 
      GREATEST(0, EXTRACT(EPOCH FROM (COALESCE(jm.paid_at, jm.approved_at) - jm.requested_at)) / 86400) as days_to_pay
    FROM job_milestones jm
    JOIN jobs j ON j.id = jm.job_id
    WHERE j.builder_id = p_builder_profile_id
      AND jm.status = 'paid'
      AND jm.requested_at IS NOT NULL
      AND (jm.paid_at IS NOT NULL OR jm.approved_at IS NOT NULL)
  LOOP
    v_total_days := v_total_days + rec.days_to_pay;
    v_count := v_count + 1;
  END LOOP;

  -- Get all time log approval times for this builder's jobs
  FOR rec IN 
    SELECT 
      GREATEST(0, EXTRACT(EPOCH FROM (tl.approved_at - tl.created_at)) / 86400) as days_to_pay
    FROM time_logs tl
    JOIN jobs j ON j.id = tl.job_id
    WHERE j.builder_id = p_builder_profile_id
      AND tl.status = 'approved'
      AND tl.approved_at IS NOT NULL
  LOOP
    v_total_days := v_total_days + rec.days_to_pay;
    v_count := v_count + 1;
  END LOOP;

  total_payments := v_count;
  
  IF v_count = 0 THEN
    avg_rating := NULL;
    avg_days_to_pay := NULL;
  ELSE
    avg_days_to_pay := ROUND(v_total_days / v_count, 1);
    avg_rating := CASE
      WHEN avg_days_to_pay <= 7 THEN 5
      WHEN avg_days_to_pay <= 14 THEN 4
      WHEN avg_days_to_pay <= 30 THEN 3
      ELSE 2
    END;
  END IF;

  RETURN NEXT;
END;
$$;

-- Update the weighted score calculation trigger for new builder review categories
-- Payment on time: 50% (auto-calculated), Site readiness: 25%, Communication: 25%
CREATE OR REPLACE FUNCTION public.calculate_review_weighted_score()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  v_reviewer_role user_role;
  v_weighted_total numeric := 0;
  v_total_weight numeric := 0;
  v_category record;
  v_job_id uuid;
  v_reviewee_id uuid;
  v_payment_rating numeric;
BEGIN
  -- Get reviewer role
  SELECT role INTO v_reviewer_role
  FROM profiles WHERE id = NEW.reviewer_id;
  
  v_job_id := NEW.job_id;
  v_reviewee_id := NEW.reviewee_id;
  
  -- Calculate weighted score based on role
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
      -- New weighting: site_readiness 25%, communication 25%
      -- Payment on time (50%) is auto-calculated and added separately
      CASE v_category.category
        WHEN 'site_readiness' THEN
          v_weighted_total := v_weighted_total + (v_category.rating * 0.25);
          v_total_weight := v_total_weight + 0.25;
        WHEN 'communication' THEN
          v_weighted_total := v_weighted_total + (v_category.rating * 0.25);
          v_total_weight := v_total_weight + 0.25;
        -- Legacy categories (for backwards compatibility)
        WHEN 'payment_on_time' THEN
          NULL; -- Skip manual payment ratings, we use auto-calculated
        WHEN 'site_readiness_communication' THEN
          v_weighted_total := v_weighted_total + (v_category.rating * 0.5);
          v_total_weight := v_total_weight + 0.5;
        ELSE
          v_weighted_total := v_weighted_total + (v_category.rating * 0.25);
          v_total_weight := v_total_weight + 0.25;
      END CASE;
    END IF;
  END LOOP;
  
  -- For subcontractor reviews of builders, add auto-calculated payment rating (50%)
  IF v_reviewer_role = 'subcontractor' THEN
    v_payment_rating := calculate_builder_payment_rating_for_job(v_job_id, v_reviewee_id);
    IF v_payment_rating IS NOT NULL THEN
      v_weighted_total := v_weighted_total + (v_payment_rating * 0.50);
      v_total_weight := v_total_weight + 0.50;
      
      -- Store the auto-calculated payment rating as a category
      INSERT INTO review_categories (review_id, category, rating)
      VALUES (NEW.id, 'payment_on_time', v_payment_rating)
      ON CONFLICT DO NOTHING;
    END IF;
  END IF;
  
  -- Update the weighted score
  IF v_total_weight > 0 THEN
    UPDATE reviews SET weighted_score = v_weighted_total / v_total_weight WHERE id = NEW.id;
  END IF;
  
  RETURN NEW;
END;
$$;