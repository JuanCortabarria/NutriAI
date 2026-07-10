# Seed data

## `ingredient_catalog.csv`

Argentine ingredient catalog (~230 items). Columns match `ingredient_catalog`
(spec §4): nutrition is per 100 g/ml (approximate values are acceptable per
spec), `grams_per_unit` is required for `unit`-based items, arrays use
Postgres literal syntax (`{gluten,lactose}`).

### Load / refresh (local)

Idempotent — existing slugs are updated, new ones inserted:

```bash
DB=$(docker ps --format '{{.Names}}' | grep supabase_db | head -1)
docker exec -i "$DB" psql -U postgres -d postgres -v ON_ERROR_STOP=1 \
  -c "create table if not exists catalog_staging (like ingredient_catalog including defaults excluding constraints); truncate catalog_staging;"
docker exec -i "$DB" psql -U postgres -d postgres -v ON_ERROR_STOP=1 \
  -c "\copy catalog_staging(slug,name_es,name_en,aisle,default_unit,allergens,diet_flags,kcal_per_100,protein_per_100,carbs_per_100,fat_per_100,fiber_per_100,grams_per_unit,price_tier,is_pantry_staple) from stdin csv header" \
  < supabase/seed/ingredient_catalog.csv
docker exec -i "$DB" psql -U postgres -d postgres -v ON_ERROR_STOP=1 -c "
  insert into ingredient_catalog (slug,name_es,name_en,aisle,default_unit,allergens,diet_flags,kcal_per_100,protein_per_100,carbs_per_100,fat_per_100,fiber_per_100,grams_per_unit,price_tier,is_pantry_staple)
  select slug,name_es,name_en,aisle,default_unit,allergens,diet_flags,kcal_per_100,protein_per_100,carbs_per_100,fat_per_100,fiber_per_100,grams_per_unit,price_tier,is_pantry_staple
  from catalog_staging
  on conflict (slug) do update set
    name_es=excluded.name_es, name_en=excluded.name_en, aisle=excluded.aisle,
    default_unit=excluded.default_unit, allergens=excluded.allergens,
    diet_flags=excluded.diet_flags, kcal_per_100=excluded.kcal_per_100,
    protein_per_100=excluded.protein_per_100, carbs_per_100=excluded.carbs_per_100,
    fat_per_100=excluded.fat_per_100, fiber_per_100=excluded.fiber_per_100,
    grams_per_unit=excluded.grams_per_unit, price_tier=excluded.price_tier,
    is_pantry_staple=excluded.is_pantry_staple;
  drop table catalog_staging;"
```

## ⚠️ Manual allergen review — REQUIRED before beta (spec §4)

The `allergens` and `diet_flags` columns are **safety-critical** and were
authored by an LLM. The spec's single manual-review task is to check them
**row by row** before any real user relies on them. Guidelines used:

- `milk-protein` (APLV) accompanies `lactose` on ALL dairy.
- Processed items were **over-tagged** on purpose (safe direction): e.g.
  galletitas dulces `{gluten,lactose,milk-protein,egg}`, pan lactal adds
  `soy`, kanikama `{fish,gluten,egg}`, chocolates add `soy` (lecithin),
  milanesas de soja `{soy,gluten}`, mayonesa `{egg,soy}`.
- Oats (`avena`) tagged `gluten` (AR cross-contamination default).
- `calamar`/`camarones`/`mejillones` → `shellfish`; canned fish → `fish`.
- Review especially: fiambres (lactose/soy binders vary by brand),
  pan de hamburguesa (`sesame` depends on brand), copos de maíz (gluten
  cross-contamination varies), morcilla (`gluten` binder varies).

`recipes` seed: `demo_sample.sql` (demo only — recipes are labeled
`source='ai', status='candidate'`, never presented as reviewed).
