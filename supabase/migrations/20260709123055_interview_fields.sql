-- Interview fields (audit §7) + fiber column.
--
-- New profile columns written by the onboarding interview. `conditions`
-- feeds the clinical gate: any diagnosed condition sets clinical_flag=true
-- and blocks plan generation (business rule #6).
-- New canonical allergen key (no DB enum, documented here): milk-protein
-- (APLV / cow's milk protein allergy — distinct from lactose intolerance).

alter table profiles
  add column first_name text,
  add column conditions text[] not null default '{}',
    -- diabetes|hypertension|cholesterol|hypothyroid|kidney|digestive|
    -- pregnancy|ed_history|medication
  add column habits jsonb not null default '{}'::jsonb,
    -- { breakfast: bool, water: 'low'|'ok'|'high', sugary: 'no'|'sometimes'|'daily',
    --   eat_out: 'rarely'|'weekly'|'often' }
  add column skill_level text
    check (skill_level in ('beginner','intermediate','advanced')),
  add column meal_prep boolean not null default false,
  add column lunchbox_needed boolean not null default false;

-- Nutrition completeness (audit C: no fiber anywhere).
alter table ingredient_catalog
  add column fiber_per_100 numeric;
