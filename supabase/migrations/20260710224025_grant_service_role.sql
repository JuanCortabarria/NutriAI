-- The service_role also needs base table GRANTs in this setup (default
-- privileges don't apply to migration-created tables here) — same gotcha as
-- the earlier authenticated grants. Without this, every service-role write
-- (recipe thumbs counters, AI-generated recipe persistence) fails with
-- "permission denied". RLS is bypassed by service_role, but GRANTs are not.

grant usage on schema public to service_role;
grant all on all tables in schema public to service_role;
grant usage, select on all sequences in schema public to service_role;

-- Future tables created by migrations get the grants automatically.
alter default privileges in schema public
  grant all on tables to service_role;
alter default privileges in schema public
  grant usage, select on sequences to service_role;
