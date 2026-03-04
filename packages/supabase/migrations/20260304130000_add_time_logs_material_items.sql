-- Add material_items to time_logs for internal (BuildMatch) job time logs.
-- materials_margin_applied and attachments already exist from prior migrations.

ALTER TABLE public.time_logs
ADD COLUMN IF NOT EXISTS material_items JSONB DEFAULT '[]'::jsonb;

COMMENT ON COLUMN public.time_logs.material_items IS 'Array of { description, amount } for materials line items on this time log';
