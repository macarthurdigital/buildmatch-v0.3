
-- Remove timber_flooring and add new trade types
ALTER TYPE public.trade_type ADD VALUE IF NOT EXISTS 'timber_windows_doors';
ALTER TYPE public.trade_type ADD VALUE IF NOT EXISTS 'aluminium_windows_doors';
