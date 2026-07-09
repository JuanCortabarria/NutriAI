-- Base table privileges for the `authenticated` role.
--
-- RLS (enabled in initial_schema) only *restricts* rows; the role still needs
-- table-level privileges underneath it, otherwise every query fails with
-- "permission denied for table ...". Writes to the shared catalog/recipe tables
-- stay service-role only (no DML granted here); service_role bypasses RLS.

grant usage on schema public to authenticated;

-- Shared, read-only-to-clients tables
grant select on ingredient_catalog to authenticated;
grant select on recipes to authenticated;
grant select on recipe_ingredients to authenticated;

-- User-owned tables (RLS scopes rows to the owner)
grant select, insert, update, delete on profiles to authenticated;
grant select, insert, update, delete on plans to authenticated;
grant select, insert, update, delete on plan_meals to authenticated;
grant select, insert, update, delete on grocery_items to authenticated;
grant select, insert, update, delete on weekly_feedback to authenticated;
