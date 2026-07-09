-- Approximate edible grams per unit for unit-based catalog items (huevo,
-- banana, …). Needed so lib/nutrition can compute recipe macros from the
-- catalog (rule #2: the LLM never does arithmetic). NULL for g/ml items.
-- Spec §4 updated in the same commit.

alter table ingredient_catalog
  add column grams_per_unit numeric;

-- Demo seed values (approximate; nutrition numbers may be approximate per
-- spec §4 — allergen tags may not).
update ingredient_catalog set grams_per_unit = 50  where slug = 'huevo';
update ingredient_catalog set grams_per_unit = 120 where slug = 'banana';
update ingredient_catalog set grams_per_unit = 100 where slug = 'cebolla';
update ingredient_catalog set grams_per_unit = 150 where slug = 'papa';
update ingredient_catalog set grams_per_unit = 80  where slug = 'zanahoria';
update ingredient_catalog set grams_per_unit = 200 where slug = 'palta';
