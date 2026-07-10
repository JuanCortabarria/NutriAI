// Plan generation orchestration (spec §5.1). Flow:
//   [1] pre-filter catalog subset (first allergen barrier, rule #1)
//   [2] query bank candidates
//   [3] LLM call — claude-haiku-4-5, structured output (spec §2)
//   [4] validate (lib/ai/validate.ts — second barrier); one retry with error
//       feedback, then user-facing error; every rejection is logged (rule #3)
//   [5] persist new recipes (status=candidate) + plan + plan_meals
//   [6] macros computed from catalog in lib/nutrition (rule #2)
// Grocery list (spec §6) is built on demand by the groceries screen.
import Anthropic from "@anthropic-ai/sdk";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";
import type { SupabaseClient } from "@supabase/supabase-js";
import { GeneratedWeek, type GeneratedWeekT } from "./schemas";
import { validateGeneratedWeek, type ValidationContext } from "./validate";
import {
  buildRetryMessage,
  buildSystemPrompt,
  buildUserMessage,
  type BankCandidate,
  type CatalogSubsetItem,
} from "./prompts";
import {
  computeRecipeMacros,
  type CatalogNutrition,
} from "@/lib/nutrition";
import {
  allergenConflicts,
  ingredientAllowedForDiet,
  recipeIsSafe,
} from "@/lib/safety";
import { createAdminClient } from "@/lib/supabase/admin";
import type { Profile } from "@/lib/supabase/server";
import { mondayOf, toDateString } from "@/lib/week";

const MODEL = "claude-haiku-4-5"; // spec §2 — budget guardrail
const MAX_OUTPUT_TOKENS = 8192; // one generation ≈ 3–4K output tokens
const TIME_CAPS: Record<string, number> = { quick: 20, medium: 40, elaborate: 75 };

export const isAiConfigured = Boolean(process.env.ANTHROPIC_API_KEY);

export type GenerateOutcome =
  | { ok: true }
  | {
      ok: false;
      reason: "not_configured" | "clinical" | "no_catalog" | "invalid_output" | "api_error";
    };

type CatalogRow = {
  id: number;
  slug: string;
  name_es: string;
  name_en: string;
  aisle: string;
  default_unit: "g" | "ml" | "unit";
  allergens: string[];
  diet_flags: string[];
  price_tier: number;
  kcal_per_100: number | null;
  protein_per_100: number | null;
  carbs_per_100: number | null;
  fat_per_100: number | null;
  grams_per_unit: number | null;
};

export async function generateWeek(
  supabase: SupabaseClient,
  userId: string,
  profile: Profile,
  locale: "es" | "en",
): Promise<GenerateOutcome> {
  if (!isAiConfigured) return { ok: false, reason: "not_configured" };
  if (profile.clinical_flag) return { ok: false, reason: "clinical" }; // rule #6

  // ---- [1] catalog + pre-filter (first barrier) ---------------------------
  const { data: catalogData, error: catErr } = await supabase
    .from("ingredient_catalog")
    .select(
      "id, slug, name_es, name_en, aisle, default_unit, allergens, diet_flags, price_tier, kcal_per_100, protein_per_100, carbs_per_100, fat_per_100, grams_per_unit",
    );
  if (catErr || !catalogData?.length) return { ok: false, reason: "no_catalog" };
  const catalog = catalogData as CatalogRow[];

  const dislikes = new Set(profile.dislikes ?? []);
  const saveMoney = (profile.goals ?? []).includes("save_money");
  const allowed = catalog.filter(
    (c) =>
      allergenConflicts(profile.allergens ?? [], c.allergens).length === 0 &&
      ingredientAllowedForDiet(profile.diet_type, c.diet_flags) &&
      !dislikes.has(c.slug) &&
      (!saveMoney || c.price_tier < 3),
  );
  if (allowed.length < 5) return { ok: false, reason: "no_catalog" };

  const allowedSlugs = new Set(allowed.map((c) => c.slug));
  const catalogSlugs = new Set(catalog.map((c) => c.slug));
  const forbiddenSlugs = new Set(
    catalog.filter((c) => !allowedSlugs.has(c.slug)).map((c) => c.slug),
  );
  const bySlug = new Map(catalog.map((c) => [c.slug, c]));
  const catalogNutrition = new Map<string, CatalogNutrition>(
    catalog.map((c) => [
      c.slug,
      {
        default_unit: c.default_unit,
        grams_per_unit: c.grams_per_unit,
        kcal_per_100: c.kcal_per_100,
        protein_per_100: c.protein_per_100,
        carbs_per_100: c.carbs_per_100,
        fat_per_100: c.fat_per_100,
      },
    ]),
  );

  const subset: CatalogSubsetItem[] = allowed.map((c) => ({
    slug: c.slug,
    name: locale === "es" ? c.name_es : c.name_en,
    aisle: c.aisle,
    price_tier: c.price_tier,
  }));

  // ---- [2] bank candidates ------------------------------------------------
  const timeCap = TIME_CAPS[profile.cooking_time] ?? 40;
  const mealsEnabled = profile.meals_enabled?.length
    ? profile.meals_enabled
    : ["breakfast", "lunch", "dinner"];

  const { data: bankData } = await supabase
    .from("recipes")
    .select(
      "id, title, slot, prep_minutes, allergens, diet_tags, kcal_per_serving, recipe_ingredients(ingredient_catalog(slug))",
    )
    .eq("language", locale)
    .in("status", ["approved", "candidate"]) // demo bank is unpromoted
    .lte("prep_minutes", timeCap + 10);

  type BankRow = {
    id: string;
    title: string;
    slot: string;
    prep_minutes: number;
    allergens: string[];
    diet_tags: string[];
    kcal_per_serving: number | null;
    recipe_ingredients: { ingredient_catalog: { slug: string } | null }[];
  };
  const bank = ((bankData ?? []) as unknown as BankRow[])
    .filter(
      (r) =>
        mealsEnabled.includes(r.slot) &&
        recipeIsSafe(profile, { allergens: r.allergens, diet_tags: r.diet_tags }),
    )
    .slice(0, 20);

  const candidates: BankCandidate[] = bank.map((r) => ({
    id: r.id,
    title: r.title,
    slot: r.slot,
    prep_minutes: r.prep_minutes,
    main_ingredients: r.recipe_ingredients
      .map((ri) => ri.ingredient_catalog?.slug)
      .filter((s): s is string => Boolean(s))
      .slice(0, 3),
  }));

  // ---- [3] LLM call with one validation retry (rule #3) -------------------
  const goalRules = buildGoalRules(profile, locale);
  const system = buildSystemPrompt(
    {
      locale,
      timeCapMinutes: timeCap,
      tierRule: saveMoney ? "1–2" : "1–3",
      goalRules,
      profileBlock: buildProfileBlock(profile, mealsEnabled),
      preferenceSummary: profile.preference_summary ?? "",
      weeklyFeedback: "",
    },
    subset,
    candidates,
  );

  const ctx: ValidationContext = {
    catalogSlugs,
    forbiddenSlugs,
    offeredBankIds: new Set(bank.map((r) => r.id)),
    bankKcal: new Map(bank.map((r) => [r.id, r.kcal_per_serving])),
    bankPrep: new Map(bank.map((r) => [r.id, r.prep_minutes])),
    timeCapMinutes: timeCap,
    mealsEnabled,
    calorieTarget: profile.calorie_target,
    catalogNutrition,
  };

  const anthropic = new Anthropic();
  const messages: Anthropic.MessageParam[] = [
    { role: "user", content: buildUserMessage(locale) },
  ];

  let week: GeneratedWeekT | null = null;
  for (let attempt = 1; attempt <= 2 && !week; attempt++) {
    let raw = "";
    try {
      const response = await anthropic.messages.create({
        model: MODEL,
        max_tokens: MAX_OUTPUT_TOKENS,
        system,
        messages,
        output_config: { format: zodOutputFormat(GeneratedWeek) },
      });
      // Budget guardrail: log token usage per generation.
      console.log(
        `[ai] generateWeek attempt ${attempt}: in=${response.usage.input_tokens} out=${response.usage.output_tokens}`,
      );
      raw = response.content
        .filter((b): b is Anthropic.TextBlock => b.type === "text")
        .map((b) => b.text)
        .join("");
    } catch (err) {
      console.error("[ai] generateWeek API error:", err);
      return { ok: false, reason: "api_error" };
    }

    const errors: string[] = [];
    let parsedWeek: GeneratedWeekT | null = null;
    try {
      const parsed = GeneratedWeek.safeParse(JSON.parse(raw));
      if (parsed.success) {
        parsedWeek = parsed.data;
      } else {
        errors.push(
          ...parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`),
        );
      }
    } catch {
      errors.push("response is not valid JSON");
    }

    if (parsedWeek) {
      const result = validateGeneratedWeek(parsedWeek, ctx);
      if (result.ok) {
        week = parsedWeek;
        break;
      }
      errors.push(...result.errors);
    }

    // Log every rejected generation (rule #3).
    console.error(
      `[ai] generateWeek attempt ${attempt} REJECTED:`,
      errors.slice(0, 12).join(" | "),
    );
    if (attempt === 1) {
      messages.push(
        { role: "assistant", content: raw || "(empty)" },
        { role: "user", content: buildRetryMessage(locale, errors.slice(0, 12)) },
      );
    }
  }

  if (!week) return { ok: false, reason: "invalid_output" };

  // ---- [5]+[6] persist ----------------------------------------------------
  return persistWeek(supabase, userId, profile, locale, week, bySlug, catalogNutrition);
}

// ---------------------------------------------------------------------------

function buildGoalRules(profile: Profile, locale: "es" | "en"): string {
  const primary = profile.goals?.[0];
  if (primary === "weight_loss" || primary === "muscle_gain") {
    const kcal = profile.calorie_target;
    if (kcal) {
      return locale === "es"
        ? `Objetivo ~${kcal} kcal/día repartidas en las comidas habilitadas; priorizá proteína en la cena.`
        : `Target ~${kcal} kcal/day across the enabled meals; prioritize protein at dinner.`;
    }
  }
  return "";
}

function buildProfileBlock(
  profile: Profile,
  mealsEnabled: readonly string[],
): string {
  const parts = [
    `diet=${profile.diet_type}`,
    `allergens=${(profile.allergens ?? []).join(",") || "none"}`,
    `dislikes=${(profile.dislikes ?? []).join(",") || "none"}`,
    `household=${profile.household_size}`,
    `meals=${mealsEnabled.join(",")}`,
    `goals=${(profile.goals ?? []).join(",")}`,
  ];
  if (profile.budget_weekly) parts.push(`budget_ars_week=${profile.budget_weekly}`);
  return parts.join(" · ");
}

/** Diet tags derived from ingredient diet_flags (vegan ⊂ vegetarian …). */
function deriveDietTags(flags: ReadonlySet<string>): string[] {
  if (flags.has("meat")) return [];
  if (flags.has("fish")) return ["pescatarian"];
  if (flags.has("dairy") || flags.has("egg") || flags.has("honey")) {
    return ["vegetarian"];
  }
  return ["vegan", "vegetarian"];
}

async function persistWeek(
  supabase: SupabaseClient,
  userId: string,
  profile: Profile,
  locale: "es" | "en",
  week: GeneratedWeekT,
  bySlug: Map<string, CatalogRow>,
  catalogNutrition: Map<string, CatalogNutrition>,
): Promise<GenerateOutcome> {
  const admin = createAdminClient();

  // Insert new recipes (status=candidate) + their ingredients via service role.
  const recipeIdByKey = new Map<string, string>(); // "day:slot" → recipe_id
  for (const day of week.days) {
    for (const meal of day.meals) {
      if (meal.kind === "bank") {
        recipeIdByKey.set(`${day.day}:${meal.slot}`, meal.bank_recipe_id);
        continue;
      }
      if (meal.kind !== "new") continue;

      const recipe = meal.recipe;
      const macros = computeRecipeMacros(recipe.ingredients, catalogNutrition);
      const allergens = new Set<string>();
      const flags = new Set<string>();
      let priceTier = 1;
      for (const ing of recipe.ingredients) {
        const cat = bySlug.get(ing.slug);
        if (!cat) continue;
        cat.allergens.forEach((a) => allergens.add(a));
        cat.diet_flags.forEach((f) => flags.add(f));
        priceTier = Math.max(priceTier, cat.price_tier);
      }

      const { data: inserted, error: recErr } = await admin
        .from("recipes")
        .insert({
          language: locale,
          title: recipe.title,
          slot: meal.slot,
          steps: recipe.steps,
          prep_minutes: recipe.prep_minutes,
          servings_base: 2,
          kcal_per_serving: macros?.kcal_per_serving ?? null,
          protein_g: macros?.protein_g ?? null,
          carbs_g: macros?.carbs_g ?? null,
          fat_g: macros?.fat_g ?? null,
          allergens: [...allergens],
          diet_tags: deriveDietTags(flags),
          price_tier: priceTier,
          source: "ai",
          status: "candidate",
        })
        .select("id")
        .single();
      if (recErr || !inserted) {
        console.error("[ai] recipe insert failed:", recErr?.message);
        return { ok: false, reason: "api_error" };
      }

      const rows = recipe.ingredients
        .map((ing) => {
          const cat = bySlug.get(ing.slug);
          return cat
            ? { recipe_id: inserted.id, ingredient_id: cat.id, qty: ing.qty, unit: ing.unit }
            : null;
        })
        .filter((r): r is NonNullable<typeof r> => r !== null);
      const { error: ingErr } = await admin.from("recipe_ingredients").insert(rows);
      if (ingErr) {
        console.error("[ai] recipe_ingredients insert failed:", ingErr.message);
        return { ok: false, reason: "api_error" };
      }
      recipeIdByKey.set(`${day.day}:${meal.slot}`, inserted.id);
    }
  }

  // Plan + meals with the user's session (RLS applies).
  const weekStart = toDateString(mondayOf());
  await supabase.from("plans").delete().eq("user_id", userId).eq("week_start", weekStart);
  const { data: plan, error: planErr } = await supabase
    .from("plans")
    .insert({
      user_id: userId,
      week_start: weekStart,
      status: "active",
      generation_input: {
        model: MODEL,
        locale,
        diet: profile.diet_type,
        allergens: profile.allergens,
        calorie_target: profile.calorie_target,
      },
    })
    .select("id")
    .single();
  if (planErr || !plan) {
    console.error("[ai] plan insert failed:", planErr?.message);
    return { ok: false, reason: "api_error" };
  }

  const servings = Math.max(1, Math.min(profile.household_size ?? 2, 10));
  const mealRows = [];
  for (const day of week.days) {
    for (const meal of day.meals) {
      const key =
        meal.kind === "leftover"
          ? `${meal.leftover_of.day}:${meal.leftover_of.slot}`
          : `${day.day}:${meal.slot}`;
      const recipeId = recipeIdByKey.get(key);
      if (!recipeId) continue; // validated earlier; defensive
      mealRows.push({
        plan_id: plan.id,
        day: day.day,
        slot: meal.slot,
        recipe_id: recipeId,
        servings,
        is_leftover: meal.kind === "leftover",
      });
    }
  }
  const { error: mealsErr } = await supabase.from("plan_meals").insert(mealRows);
  if (mealsErr) {
    console.error("[ai] plan_meals insert failed:", mealsErr.message);
    return { ok: false, reason: "api_error" };
  }

  return { ok: true };
}
