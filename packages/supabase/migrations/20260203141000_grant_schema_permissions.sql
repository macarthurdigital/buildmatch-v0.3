-- Grant schema-level permissions to anon and authenticated roles
-- This is required even when table-level GRANTs exist
-- Without these, you get "permission denied for schema public" errors

GRANT USAGE ON SCHEMA public TO anon, authenticated;
GRANT CREATE ON SCHEMA public TO anon, authenticated;
