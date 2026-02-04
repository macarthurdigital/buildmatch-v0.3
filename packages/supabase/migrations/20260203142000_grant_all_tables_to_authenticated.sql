-- Grant ALL permissions on all public schema tables to both anon and authenticated roles
-- This ensures users can perform all operations (SELECT, INSERT, UPDATE, DELETE)
-- RLS policies will still control row-level access

-- Dynamically grant permissions on all existing tables to authenticated role
DO $$
DECLARE
    table_record RECORD;
BEGIN
    FOR table_record IN 
        SELECT tablename 
        FROM pg_tables 
        WHERE schemaname = 'public'
        AND tablename NOT LIKE 'pg_%'
        AND tablename NOT LIKE '_%'
    LOOP
        -- Grant ALL privileges on the table to authenticated
        EXECUTE format('GRANT ALL ON TABLE public.%I TO authenticated', table_record.tablename);
        RAISE NOTICE 'Granted ALL on public.% to authenticated', table_record.tablename;
        
        -- Also grant to anon role (needed when using anon key with authenticated JWT)
        EXECUTE format('GRANT ALL ON TABLE public.%I TO anon', table_record.tablename);
        RAISE NOTICE 'Granted ALL on public.% to anon', table_record.tablename;
    END LOOP;
END $$;

-- Also grant permissions on sequences (for tables with SERIAL/auto-increment columns)
DO $$
DECLARE
    seq_record RECORD;
BEGIN
    FOR seq_record IN 
        SELECT sequence_name 
        FROM information_schema.sequences 
        WHERE sequence_schema = 'public'
    LOOP
        EXECUTE format('GRANT ALL ON SEQUENCE public.%I TO authenticated', seq_record.sequence_name);
        RAISE NOTICE 'Granted ALL on sequence public.% to authenticated', seq_record.sequence_name;
        
        EXECUTE format('GRANT ALL ON SEQUENCE public.%I TO anon', seq_record.sequence_name);
        RAISE NOTICE 'Granted ALL on sequence public.% to anon', seq_record.sequence_name;
    END LOOP;
END $$;
