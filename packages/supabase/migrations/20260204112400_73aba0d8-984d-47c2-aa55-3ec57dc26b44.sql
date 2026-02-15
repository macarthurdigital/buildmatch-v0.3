-- Add new trade types to the enum
ALTER TYPE trade_type ADD VALUE IF NOT EXISTS 'formwork';
ALTER TYPE trade_type ADD VALUE IF NOT EXISTS 'steel_fixing';
ALTER TYPE trade_type ADD VALUE IF NOT EXISTS 'timber_flooring';
ALTER TYPE trade_type ADD VALUE IF NOT EXISTS 'carpet_laying';
ALTER TYPE trade_type ADD VALUE IF NOT EXISTS 'scaffolding';
ALTER TYPE trade_type ADD VALUE IF NOT EXISTS 'off_form_concrete';
ALTER TYPE trade_type ADD VALUE IF NOT EXISTS 'landscaping';

-- Add other_trade column to subcontractor_profiles for custom trade descriptions
ALTER TABLE subcontractor_profiles 
ADD COLUMN IF NOT EXISTS other_trade_description text;