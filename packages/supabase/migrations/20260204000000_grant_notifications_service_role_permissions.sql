-- Grant service_role permissions on notifications table
-- This is needed for API routes that use service role client to insert notifications
-- If 20260203146100_grant_notifications_table_permissions.sql was already applied,
-- run this migration to add service_role permissions

GRANT SELECT, INSERT, UPDATE, DELETE ON public.notifications TO service_role;
