-- Nutri AI — initial schema + RLS (spec §4).
--
-- RLS model:
--   * Every user-owned table enforces ownership (user_id = auth.uid(), or via
--     the owning plan for plan-scoped tables).
--   * ingredient_catalog / recipes / recipe_ingredients are read-only to
--     authenticated clients; all writes go through the service role, which
--     bypasses RLS.
-- Migrations are append-only.

-- ============================================================
-- Tables
-- ============================================================

create table profiles (
  id uuid primary key references auth.users on delete cascade,
  language text not null default 'es' check (language in ('es','en')),
  country text not null default 'AR',
  household_size int not null default 2 check (household_size between 1 and 10),
  goals text[] not null default '{balanced}',
    -- balanced | save_money | save_time | weight_loss | muscle_gain
  meals_enabled text[] not null default '{breakfast,lunch,dinner}',  -- + snack
  budget_weekly numeric,                    -- ARS, nullable = "no strict budget"
  cooking_time text not null default 'medium'
    check (cooking_time in ('quick','medium','elaborate')),  -- ≤20 / ≤40 / 60+ min
  diet_type text not null default 'omnivore'
    check (diet_type in ('omnivore','vegetarian','vegan','pescatarian')),
  allergens text[] not null default '{}',   -- canonical keys, see catalog
  dislikes text[] not null default '{}',    -- catalog slugs
  -- only when goal is weight_loss/muscle_gain:
  sex text, birth_year int, weight_kg numeric, height_cm numeric,
  activity_level text, calorie_target int,  -- computed, floor 1400
  preference_summary text,                  -- LLM-maintained memory, ≤600 chars
  clinical_flag boolean not null default false, -- screened out at onboarding
  created_at timestamptz default now(), updated_at timestamptz default now()
);

create table ingredient_catalog (
  id serial primary key,
  slug text unique not null,               -- 'palta', 'nalga', 'arroz-largo-fino'
  name_es text not null, name_en text not null,
  aisle text not null check (aisle in
    ('verduleria','carniceria','pescaderia','fiambreria','lacteos',
     'almacen','panaderia','congelados','bebidas','otros')),
  default_unit text not null check (default_unit in ('g','ml','unit')),
  allergens text[] not null default '{}',
    -- gluten|lactose|nuts|peanut|egg|fish|shellfish|soy|sesame
  diet_flags text[] not null default '{}', -- meat|fish|dairy|egg|honey (for diet filtering)
  kcal_per_100 numeric, protein_per_100 numeric,
  carbs_per_100 numeric, fat_per_100 numeric,
  price_tier int not null default 2 check (price_tier between 1 and 3),
  is_pantry_staple boolean not null default false  -- sal, aceite, pimienta...
);

create table recipes (                      -- the hybrid bank
  id uuid primary key default gen_random_uuid(),
  language text not null check (language in ('es','en')),
  title text not null,
  slot text not null check (slot in ('breakfast','lunch','dinner','snack')),
  steps jsonb not null,                     -- string[] , max 8
  prep_minutes int not null,
  servings_base int not null default 2,     -- all qtys stored for 2 servings
  kcal_per_serving int, protein_g int, carbs_g int, fat_g int,  -- computed from catalog
  allergens text[] not null default '{}',   -- denormalized from ingredients
  diet_tags text[] not null default '{}',   -- vegan ⊂ vegetarian ⊂ ...
  price_tier int not null default 2,
  source text not null default 'ai' check (source in ('ai','curated')),
  status text not null default 'candidate'
    check (status in ('candidate','approved','rejected')),
  thumbs_up int not null default 0, thumbs_down int not null default 0,
  created_at timestamptz default now()
);
-- promotion job: candidate → approved when thumbs_up ≥ 3 and thumbs_up ≥ 3×thumbs_down
-- candidate → rejected when thumbs_down ≥ 3 and thumbs_down > thumbs_up

create table recipe_ingredients (
  recipe_id uuid references recipes on delete cascade,
  ingredient_id int references ingredient_catalog,
  qty numeric not null, unit text not null,  -- qty for servings_base
  primary key (recipe_id, ingredient_id)
);

create table plans (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references profiles on delete cascade,
  week_start date not null,                 -- Monday
  status text not null default 'active' check (status in ('active','archived')),
  generation_input jsonb,                   -- profile+prefs snapshot (debugging/replay)
  created_at timestamptz default now(),
  unique (user_id, week_start)
);

create table plan_meals (
  id uuid primary key default gen_random_uuid(),
  plan_id uuid not null references plans on delete cascade,
  day int not null check (day between 0 and 6),
  slot text not null,
  recipe_id uuid not null references recipes,
  servings int not null,
  is_leftover boolean not null default false, -- points at earlier batch-cook meal
  rating int check (rating in (-1,1)),
  cooked boolean not null default false,
  unique (plan_id, day, slot)
);

create table grocery_items (
  id uuid primary key default gen_random_uuid(),
  plan_id uuid not null references plans on delete cascade,
  ingredient_id int not null references ingredient_catalog,
  qty numeric not null, unit text not null,
  aisle text not null,                      -- denormalized for sorted rendering
  checked boolean not null default false,
  have_already boolean not null default false,
  unique (plan_id, ingredient_id)
);

create table weekly_feedback (
  plan_id uuid primary key references plans on delete cascade,
  effort text check (effort in ('too_much','ok','want_more')),
  budget_fit text check (budget_fit in ('over','ok','under')),
  variety text check (variety in ('repetitive','ok','too_varied')),
  notes text,
  created_at timestamptz default now()
);

-- ============================================================
-- Row Level Security
-- ============================================================

-- ---- User-owned tables ----

alter table profiles enable row level security;
create policy "profiles_owner_all" on profiles
  for all to authenticated
  using (auth.uid() = id)
  with check (auth.uid() = id);

alter table plans enable row level security;
create policy "plans_owner_all" on plans
  for all to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- ---- Plan-scoped tables (ownership via the owning plan) ----

alter table plan_meals enable row level security;
create policy "plan_meals_owner_all" on plan_meals
  for all to authenticated
  using (exists (
    select 1 from plans
    where plans.id = plan_meals.plan_id and plans.user_id = auth.uid()
  ))
  with check (exists (
    select 1 from plans
    where plans.id = plan_meals.plan_id and plans.user_id = auth.uid()
  ));

alter table grocery_items enable row level security;
create policy "grocery_items_owner_all" on grocery_items
  for all to authenticated
  using (exists (
    select 1 from plans
    where plans.id = grocery_items.plan_id and plans.user_id = auth.uid()
  ))
  with check (exists (
    select 1 from plans
    where plans.id = grocery_items.plan_id and plans.user_id = auth.uid()
  ));

alter table weekly_feedback enable row level security;
create policy "weekly_feedback_owner_all" on weekly_feedback
  for all to authenticated
  using (exists (
    select 1 from plans
    where plans.id = weekly_feedback.plan_id and plans.user_id = auth.uid()
  ))
  with check (exists (
    select 1 from plans
    where plans.id = weekly_feedback.plan_id and plans.user_id = auth.uid()
  ));

-- ---- Shared, read-only-to-clients tables ----
-- No write policies: inserts/updates/deletes only via the service role, which
-- bypasses RLS. Reads are allowed to any authenticated user.

alter table ingredient_catalog enable row level security;
create policy "ingredient_catalog_read" on ingredient_catalog
  for select to authenticated using (true);

alter table recipes enable row level security;
create policy "recipes_read" on recipes
  for select to authenticated using (true);

alter table recipe_ingredients enable row level security;
create policy "recipe_ingredients_read" on recipe_ingredients
  for select to authenticated using (true);
