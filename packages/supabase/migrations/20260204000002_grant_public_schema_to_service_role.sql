-- Fix "permission denied for schema public" error for service_role
-- Service role needs USAGE permission on the public schema before it can access tables

GRANT USAGE ON SCHEMA public TO service_role;
GRANT ALL ON SCHEMA public TO service_role;
