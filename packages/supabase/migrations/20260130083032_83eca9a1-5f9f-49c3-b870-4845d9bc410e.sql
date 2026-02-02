-- Update subcontractor review weightings: Job Quality 50%, others split evenly at ~16.67% each
CREATE OR REPLACE FUNCTION public.calculate_review_weighted_score()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  v_reviewer_role user_role;
  v_reviewee_id uuid := NEW.reviewee_id;
  v_job_id uuid := NEW.job_id;
  v_categories jsonb;
  v_weighted_total numeric := 0;
  v_total_weight numeric := 0;
  v_category record;
  v_payment_rating numeric;
BEGIN
  -- Get reviewer role
  SELECT role INTO v_reviewer_role
  FROM profiles WHERE id = NEW.reviewer_id;
  
  -- Calculate weighted score based on role
  FOR v_category IN 
    SELECT category, rating FROM review_categories WHERE review_id = NEW.id
  LOOP
    IF v_reviewer_role = 'builder' THEN
      -- Builder reviewing subcontractor
      -- Job Quality: 50%, others: ~16.67% each
      CASE v_category.category
        WHEN 'job_quality' THEN
          v_weighted_total := v_weighted_total + (v_category.rating * 0.50);
          v_total_weight := v_total_weight + 0.50;
        WHEN 'cleanliness' THEN
          v_weighted_total := v_weighted_total + (v_category.rating * 0.1667);
          v_total_weight := v_total_weight + 0.1667;
        WHEN 'reliability_timeliness' THEN
          v_weighted_total := v_weighted_total + (v_category.rating * 0.1667);
          v_total_weight := v_total_weight + 0.1667;
        WHEN 'communication' THEN
          v_weighted_total := v_weighted_total + (v_category.rating * 0.1667);
          v_total_weight := v_total_weight + 0.1667;
        ELSE
          v_weighted_total := v_weighted_total + (v_category.rating * 0.1667);
          v_total_weight := v_total_weight + 0.1667;
      END CASE;
    ELSE
      -- Subcontractor reviewing builder
      -- Payment on time: 50% (auto-calculated), Site readiness: 25%, Communication: 25%
      CASE v_category.category
        WHEN 'site_readiness' THEN
          v_weighted_total := v_weighted_total + (v_category.rating * 0.25);
          v_total_weight := v_total_weight + 0.25;
        WHEN 'communication' THEN
          v_weighted_total := v_weighted_total + (v_category.rating * 0.25);
          v_total_weight := v_total_weight + 0.25;
        WHEN 'payment_on_time' THEN
          -- Skip - we'll add this separately with auto-calculation
          NULL;
        ELSE
          v_weighted_total := v_weighted_total + (v_category.rating * 0.25);
          v_total_weight := v_total_weight + 0.25;
      END CASE;
    END IF;
  END LOOP;
  
  -- For subcontractor reviewing builder, auto-calculate payment rating
  IF v_reviewer_role = 'subcontractor' THEN
    v_payment_rating := calculate_builder_payment_rating_for_job(v_job_id, v_reviewee_id);
    IF v_payment_rating IS NOT NULL THEN
      v_weighted_total := v_weighted_total + (v_payment_rating * 0.50);
      v_total_weight := v_total_weight + 0.50;
      
      -- Insert auto-calculated payment rating as a category
      INSERT INTO review_categories (review_id, category, rating)
      VALUES (NEW.id, 'payment_on_time', v_payment_rating)
      ON CONFLICT DO NOTHING;
    END IF;
  END IF;
  
  -- Calculate final weighted score
  IF v_total_weight > 0 THEN
    NEW.weighted_score := v_weighted_total / v_total_weight;
    NEW.overall_rating := ROUND(v_weighted_total / v_total_weight, 1);
  ELSE
    NEW.weighted_score := NEW.rating;
    NEW.overall_rating := NEW.rating;
  END IF;
  
  RETURN NEW;
END;
$$;