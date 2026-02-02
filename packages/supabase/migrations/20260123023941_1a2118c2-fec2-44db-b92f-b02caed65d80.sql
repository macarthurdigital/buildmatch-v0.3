-- Add new trade types to enum used by jobs.trade_type and subcontractor_profiles.trades
DO $$
BEGIN
  -- Using IF NOT EXISTS where supported; wrapped to be idempotent.
  BEGIN
    ALTER TYPE public.trade_type ADD VALUE IF NOT EXISTS 'silicone';
  EXCEPTION WHEN duplicate_object THEN NULL;
  END;

  BEGIN
    ALTER TYPE public.trade_type ADD VALUE IF NOT EXISTS 'waterproofing';
  EXCEPTION WHEN duplicate_object THEN NULL;
  END;

  BEGIN
    ALTER TYPE public.trade_type ADD VALUE IF NOT EXISTS 'joinery';
  EXCEPTION WHEN duplicate_object THEN NULL;
  END;

  BEGIN
    ALTER TYPE public.trade_type ADD VALUE IF NOT EXISTS 'windows_doors';
  EXCEPTION WHEN duplicate_object THEN NULL;
  END;

  BEGIN
    ALTER TYPE public.trade_type ADD VALUE IF NOT EXISTS 'aircon_refrigeration';
  EXCEPTION WHEN duplicate_object THEN NULL;
  END;

  BEGIN
    ALTER TYPE public.trade_type ADD VALUE IF NOT EXISTS 'home_automation';
  EXCEPTION WHEN duplicate_object THEN NULL;
  END;

  BEGIN
    ALTER TYPE public.trade_type ADD VALUE IF NOT EXISTS 'metal_fabrication';
  EXCEPTION WHEN duplicate_object THEN NULL;
  END;
END $$;