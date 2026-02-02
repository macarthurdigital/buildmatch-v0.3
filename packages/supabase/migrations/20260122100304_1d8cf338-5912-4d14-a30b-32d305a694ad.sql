-- Recreate pg_net extension in non-public schema to satisfy linter

CREATE SCHEMA IF NOT EXISTS extensions;

-- pg_net doesn't support ALTER EXTENSION ... SET SCHEMA, so we recreate it.
-- If you are using pg_net objects, they will be recreated under the extensions schema.
DROP EXTENSION IF EXISTS pg_net;
CREATE EXTENSION IF NOT EXISTS pg_net WITH SCHEMA extensions;