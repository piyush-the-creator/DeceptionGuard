-- Ensure Supabase `authenticated` and `service_role` roles have table-level privileges
-- on all `public` tables so Row Level Security (RLS) policies in 0002_rls_policies.sql
-- can be evaluated without "permission denied for table ..." errors.

GRANT USAGE ON SCHEMA public TO anon, authenticated, service_role;

GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO authenticated;
GRANT ALL PRIVILEGES ON ALL TABLES IN SCHEMA public TO service_role;

GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.current_user_role() TO authenticated, service_role;
