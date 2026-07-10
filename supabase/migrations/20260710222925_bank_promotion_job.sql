-- Bank promotion job (spec §4): candidate recipes are promoted or rejected
-- from accumulated ratings. Runs daily via pg_cron; can also be invoked
-- manually with `select promote_bank_recipes();`.

create or replace function promote_bank_recipes()
returns void
language sql
security definer
set search_path = public
as $$
  update recipes
     set status = 'approved'
   where status = 'candidate'
     and thumbs_up >= 3
     and thumbs_up >= 3 * thumbs_down;

  update recipes
     set status = 'rejected'
   where status = 'candidate'
     and thumbs_down >= 3
     and thumbs_down > thumbs_up;
$$;

create extension if not exists pg_cron;

select cron.schedule(
  'promote-bank-recipes',
  '0 3 * * *', -- daily 03:00 UTC
  $$select promote_bank_recipes()$$
)
where not exists (
  select 1 from cron.job where jobname = 'promote-bank-recipes'
);
