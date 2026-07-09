# Nutri AI — Technical Specification (MVP)

**Version:** 1.0 · Companion to `nutri-ai-development-plan.md` · Audience: implementing developer (Claude Code)

---

## 1. Repo Structure

```
nutri-ai/
├── CLAUDE.md
├── app/
│   └── [locale]/                    # es | en (next-intl routing)
│       ├── (marketing)/page.tsx     # welcome + language + auth
│       ├── onboarding/              # multi-step wizard
│       ├── (app)/                   # authenticated shell (bottom nav)
│       │   ├── plan/page.tsx        # weekly plan (home)
│       │   ├── recipe/[id]/page.tsx
│       │   ├── groceries/page.tsx
│       │   ├── checkin/page.tsx
│       │   └── profile/page.tsx
│       └── legal/                   # terms + disclaimer
├── lib/
│   ├── ai/
│   │   ├── prompts.ts               # system/user prompt builders
│   │   ├── schemas.ts               # Zod output schemas
│   │   ├── generate.ts              # plan + swap generation orchestration
│   │   └── validate.ts              # schema + allergen + rules validation
│   ├── grocery.ts                   # deterministic list builder
│   ├── nutrition.ts                 # calorie target (Mifflin-St Jeor), macro rollups
│   └── supabase/                    # client/server helpers
├── messages/es.json, en.json        # UI strings
├── supabase/
│   ├── migrations/
│   └── seed/ingredient_catalog.csv  # ~300 rows, AR vocabulary
└── e2e/                             # Playwright smoke tests
```

## 2. Accounts & Environment (owner setup, ~30 min)

Already have: GitHub, Vercel. Still needed: **Supabase project** (free tier), **Anthropic API key**, PostHog + Sentry (free, can wait until Phase 3).

```
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_ANON_KEY=
SUPABASE_SERVICE_ROLE_KEY=        # server only
ANTHROPIC_API_KEY=                # server only
NEXT_PUBLIC_POSTHOG_KEY=          # Phase 3
SENTRY_DSN=                       # Phase 3
```

Supabase Auth providers: Google OAuth + email magic link. Model: `claude-haiku-4-5` (upgradeable per-call if quality demands; measure first).

## 3. Design Tokens ("fresh & clean")

```
--primary:      #16A34A   (green-600; CTAs, active states)
--primary-dark: #15803D   (pressed)
--bg:           #FFFFFF   --surface: #F7FAF8  (cards)
--text:         #0F172A   --text-muted: #64748B
--accent:       #F59E0B   (macros/energy highlights)
--danger:       #DC2626   (allergen warnings)
--radius: 16px cards, 12px inputs · Font: Inter (400/500/600)
```

shadcn/ui components on Tailwind. Mobile-first: single column, bottom tab nav (Plan · Groceries · Check-in · Profile), thumb-reachable primary actions. Meal cards: title, prep-time chip, slot icon; no food photos in MVP (placeholder gradient per slot).

## 4. Data Model (Supabase migrations)

All user-owned tables get RLS `user_id = auth.uid()`. `ingredient_catalog` and `recipes` are readable by all authenticated users; writable only via service role.

```sql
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
    -- gluten|lactose|milk-protein|nuts|peanut|egg|fish|shellfish|soy|sesame
    -- (milk-protein = APLV, distinct from lactose intolerance)
  diet_flags text[] not null default '{}', -- meat|fish|dairy|egg|honey (for diet filtering)
  kcal_per_100 numeric, protein_per_100 numeric,
  carbs_per_100 numeric, fat_per_100 numeric,
  fiber_per_100 numeric,                   -- nutrition completeness
  grams_per_unit numeric,                  -- approx edible g per 1 unit (unit-based items);
                                           -- required by lib/nutrition macro math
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
```

**Catalog seeding:** generate the ~300-row CSV with an LLM (Argentine vocabulary: palta, choclo, zapallo, nalga, roast beef, queso cremoso…), then manually review the `allergens` and `diet_flags` columns row by row — this is the safety-critical data and the single manual-review task in the project. Nutrition numbers may be approximate; allergen tags may not.

## 5. Generation Pipeline

### 5.1 Flow (server action `generateWeek`)

```
profile + preference_summary + weekly_feedback
        │
[1] Build catalog subset: exclude user allergens, diet violations, dislikes;
    if save_money goal → drop price_tier 3. Send as slug list w/ name+aisle+tier.
[2] Query bank: approved recipes matching language/slot/diet/allergens/time/tier
    → sample up to 20 candidates (id, title, slot, prep_minutes, main ingredients).
[3] LLM call (structured JSON): compose 7 days × enabled slots.
    Reuse bank recipes by id where fitting; invent new ones to fill gaps.
[4] Validate (lib/ai/validate.ts):
    a. Zod schema parse
    b. Every new-recipe ingredient slug ∈ full catalog AND ∉ user allergens/diet/dislikes
    c. Every bank_recipe_id ∈ offered candidates
    d. prep_minutes ≤ cooking_time cap (dinner may exceed by 10' on weekends)
    e. If calorie_target set: daily kcal within target ±15% (computed from catalog, not LLM)
    → on failure: one retry with error feedback appended; second failure → user-facing
      "try again" error (log to Sentry).
[5] Persist: new recipes (status=candidate) + recipe_ingredients, plan, plan_meals.
[6] Compute macros per recipe from catalog data (lib/nutrition.ts). Store on recipe.
[7] Build grocery list (lib/grocery.ts, §6). Persist grocery_items.
```

Swap (`swapMeal`): same pipeline scoped to one slot; prompt gets "different from: [current + rejected titles]"; returns 3 options (bank-first — often zero LLM cost); on selection, diff and update grocery list quantities.

Preference memory (`updatePreferences`): after weekly check-in, one small LLM call merges ratings + feedback into `preference_summary` (≤600 chars, both explicit "no fish" and inferred "quick lunches rated higher").

### 5.2 System prompt (plan generation — full text, ES shown; EN mirror)

```
Sos un nutricionista práctico argentino que planifica la semana de comidas de
una familia real. Generás planes simples, ricos, económicos y realistas —
cocina casera argentina y platos internacionales comunes, no alta cocina.

REGLAS DURAS (violarlas invalida el plan):
1. Usá SOLO ingredientes de la lista CATALOGO (referencialos por slug exacto).
2. Respetá el tiempo máximo de cocina por comida: {time_cap} min.
3. Máximo 8 pasos por receta, pasos cortos e inequívocos.
4. Reutilizá ingredientes entre comidas de la semana (menos compras, menos
   desperdicio). Ideal: un mismo ingrediente fresco aparece en ≥2 recetas.
5. Incluí 1-2 cocciones en tanda ("batch") con sobras usadas en otra comida
   marcada como leftover_of.
6. Presupuesto: priorizá ingredientes price_tier {tier_rule}.
7. Cantidades para 2 porciones (el sistema escala después).
8. {goal_rules}  // p.ej. "Objetivo ~{kcal} kcal/día repartidas en las comidas
   habilitadas; priorizá proteína en cena" — o vacío para 'balanced'
9. Variedad: no repitas la misma receta principal dos días seguidos.

PERFIL: {profile_block}
PREFERENCIAS APRENDIDAS: {preference_summary}
FEEDBACK ÚLTIMA SEMANA: {weekly_feedback}
CATALOGO: {catalog_subset}          // slug · nombre · pasillo · tier
BANCO (reutilizá por id si encajan): {bank_candidates}

Respondé ÚNICAMENTE con JSON válido según el schema provisto.
```

### 5.3 Output schema (lib/ai/schemas.ts)

```ts
export const NewRecipe = z.object({
  title: z.string().min(4),
  steps: z.array(z.string()).min(2).max(8),
  prep_minutes: z.number().int().positive(),
  ingredients: z.array(z.object({
    slug: z.string(),                    // validated against catalog post-parse
    qty: z.number().positive(),         // for 2 servings
    unit: z.enum(['g','ml','unit']),
  })).min(2).max(14),
});

export const GeneratedWeek = z.object({
  days: z.array(z.object({
    day: z.number().int().min(0).max(6),
    meals: z.array(z.discriminatedUnion('kind', [
      z.object({ kind: z.literal('bank'),     slot: Slot, bank_recipe_id: z.string().uuid() }),
      z.object({ kind: z.literal('new'),      slot: Slot, recipe: NewRecipe }),
      z.object({ kind: z.literal('leftover'), slot: Slot,
                 leftover_of: z.object({ day: z.number(), slot: Slot }) }),
    ])),
  })).length(7),
  batch_cooking_notes: z.string().max(400).optional(),
});
```

Use the API's structured-output/tool-use mode with this schema so parsing failures are rare; Zod remains the source of truth server-side.

## 6. Grocery List Algorithm (lib/grocery.ts — pure functions, unit-tested)

1. Collect all `recipe_ingredients` for the week's meals (skip `is_leftover`).
2. Scale: `qty × servings / servings_base` per meal, per ingredient.
3. Consolidate by `ingredient_id` (units are uniform per ingredient by construction).
4. Round up to purchasable amounts: g→next 50 g (≥500 g→next 100 g), ml→next 100 ml, units→ceil.
5. Flag `is_pantry_staple` → rendered in a collapsed "Ya lo tenés?" section, `have_already` defaulted true.
6. Group by `aisle`, fixed order: verdulería → carnicería → pescadería → fiambrería → lácteos → panadería → almacén → congelados → bebidas → otros.
7. Client: checkbox state persists (Supabase write-through + optimistic UI); list cached offline via PWA service worker — must work with no signal inside the supermarket.

## 7. Screen Specs (terse; states: loading / empty / error for all)

1. **Welcome** — ES/EN toggle, one-line promise, Google + magic-link buttons, legal links. Event: `auth_started`.
2. **Onboarding** — steps: goals(multi) → diet type → allergens(chips) + dislikes(search over catalog) → budget slider (ARS, optional "sin presupuesto fijo") → time per meal → meal slots → household size → [conditional: body metrics + activity] → generating screen (streamed progress messages, 10–25 s). Clinical screen: allergy/goal step includes "¿Condición médica que afecte tu dieta?" → if yes: `clinical_flag=true`, block generation, show professional-guidance message. Event: `onboarding_completed`.
3. **Plan (home)** — week strip (Mon–Sun), today expanded; meal cards per enabled slot; leftover badge; actions: open, swap, regenerate week (confirm dialog). Event: `plan_generated`, `recipe_opened`.
4. **Recipe** — ingredients scaled to household (toggle servings), steps as checkable list, macros row ("estimado"), 👍/👎, "La cociné". Events: `meal_rated`, `meal_cooked`.
5. **Groceries** — aisle sections, item = name + qty + checkbox; staples collapsed; progress bar ("14/23"). Works offline. Event: `grocery_opened`, `item_checked`.
6. **Swap sheet** — 3 alternatives (bank-first), "sorprendeme" for a 4th generated option; selection updates plan + groceries. Event: `meal_swapped`.
7. **Check-in** — Sunday nudge; 3 questions (effort/budget/variety) + free text; triggers preference update + offers next week's generation. Events: `checkin_completed`, `week2_generated` (retention north star).
8. **Profile** — edit all onboarding answers (edits apply from next generation), language, sign out, delete account (Supabase cascade), disclaimer copy.

Disclaimer (footer of Plan + Recipe + onboarding final step): *"Nutri AI genera sugerencias con IA y no reemplaza a un profesional de la salud. Valores nutricionales estimados."*

## 8. i18n

`next-intl`, locale segment routing (`/es/...`, `/en/...`). UI strings in `messages/*.json`. Generated content is produced directly in the profile language (recipes are not translated post-hoc; a bank recipe belongs to one language — bank fills per language independently). Catalog carries both names; grocery list renders `name_{locale}`. Argentina defaults regardless of language: ARS, metric, local aisles.

## 9. Analytics (PostHog, Phase 3)

Funnel: `auth_started → onboarding_completed → plan_generated → grocery_opened → checkin_completed → week2_generated`. North star: **% of users who generate a week-2 plan** (target ≥40% in beta). Guardrail metrics: generation failure rate (<5%), median generation latency (<25 s), swap rate per plan (1–4 healthy; >6 signals bad plans).

## 10. Build Order (maps to plan §11; each step = a Claude Code session)

1. Scaffold: Next.js 15 + TS + Tailwind + shadcn + next-intl + Supabase clients + auth flow + deploy to Vercel.
2. Migrations + RLS + seed catalog CSV + catalog review pass (manual).
3. Onboarding wizard → profiles write. Calorie-target computation + clinical screen.
4. `lib/ai/*`: prompts, schemas, generate, validate + unit tests (validator gets fixture-based tests incl. allergen-violation fixtures).
5. Plan + Recipe screens reading persisted plans.
6. `lib/grocery.ts` + tests → Groceries screen + offline caching.
7. Swap flow. 8. Ratings + check-in + preference memory + promotion job (Supabase cron).
9. Legal copy, empty/error states, PostHog, Sentry, Playwright smoke (onboard→generate→groceries).
10. Beta: seed 15–25 testers, weekly review of bad-output log + metrics.

**Definition of done for MVP:** a new user in either language onboards in <3 min, gets a valid safe week in <25 s, shops with the list offline, swaps a meal, and week 2 visibly reflects their feedback.
