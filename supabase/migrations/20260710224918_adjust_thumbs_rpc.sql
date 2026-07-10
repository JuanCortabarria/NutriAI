-- Atomic thumbs-counter adjustment. Replaces the read-modify-write in
-- rateMeal, which lost updates under concurrent ratings. Service-role only:
-- authenticated clients must never adjust counters directly (they could
-- inflate votes and game the bank promotion job).

create or replace function adjust_recipe_thumbs(
  p_recipe_id uuid,
  p_up_delta int,
  p_down_delta int
)
returns void
language sql
security definer
set search_path = public
as $$
  update recipes
     set thumbs_up   = greatest(0, thumbs_up + p_up_delta),
         thumbs_down = greatest(0, thumbs_down + p_down_delta)
   where id = p_recipe_id
     -- deltas come from a single rating transition; never more than ±1 each
     and abs(p_up_delta) <= 1
     and abs(p_down_delta) <= 1;
$$;

revoke execute on function adjust_recipe_thumbs(uuid, int, int) from public;
revoke execute on function adjust_recipe_thumbs(uuid, int, int) from anon;
revoke execute on function adjust_recipe_thumbs(uuid, int, int) from authenticated;
grant execute on function adjust_recipe_thumbs(uuid, int, int) to service_role;
