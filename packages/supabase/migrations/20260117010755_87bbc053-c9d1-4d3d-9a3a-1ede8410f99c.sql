-- Change rating columns from integer to numeric to support half-star ratings (0.5 increments)

-- Update reviews table
ALTER TABLE public.reviews 
ALTER COLUMN rating TYPE numeric USING rating::numeric;

ALTER TABLE public.reviews 
ALTER COLUMN overall_rating TYPE numeric USING overall_rating::numeric;

-- Update review_categories table
ALTER TABLE public.review_categories 
ALTER COLUMN rating TYPE numeric USING rating::numeric;