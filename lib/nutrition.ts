// Calorie target (Mifflin-St Jeor), water estimate and macro split.
// Pure, unit-tested functions — the LLM never does this arithmetic (rule #2).
// All outputs are estimates and the UI must label them as such.

export type Sex = "female" | "male" | "other";
export type ActivityLevel = "sedentary" | "light" | "moderate" | "high";
export type PrimaryGoal =
  | "weight_loss"
  | "muscle_gain"
  | "balanced"
  | (string & {});

export const CALORIE_FLOOR = 1400; // spec §4: computed target, floor 1400

const ACTIVITY_FACTOR: Record<ActivityLevel, number> = {
  sedentary: 1.2,
  light: 1.375,
  moderate: 1.55,
  high: 1.725,
};

export type BodyInput = {
  sex: Sex;
  age: number;
  weightKg: number;
  heightCm: number;
};

/**
 * Basal metabolic rate — Mifflin-St Jeor.
 * male: 10w + 6.25h − 5a + 5 · female: 10w + 6.25h − 5a − 161.
 * For sex "other"/undisclosed we use the midpoint constant (−78).
 */
export function bmrMifflinStJeor({ sex, age, weightKg, heightCm }: BodyInput): number {
  const constant = sex === "male" ? 5 : sex === "female" ? -161 : -78;
  return 10 * weightKg + 6.25 * heightCm - 5 * age + constant;
}

export function activityFactor(level: ActivityLevel): number {
  return ACTIVITY_FACTOR[level];
}

/**
 * Daily calorie target: BMR × activity, adjusted per goal
 * (weight_loss −15%, muscle_gain +10%, otherwise maintenance),
 * rounded to the nearest 50 kcal and never below CALORIE_FLOOR.
 */
export function calorieTarget(
  body: BodyInput,
  activity: ActivityLevel,
  goal: PrimaryGoal,
): number {
  const tdee = bmrMifflinStJeor(body) * activityFactor(activity);
  const adjusted =
    goal === "weight_loss" ? tdee * 0.85 : goal === "muscle_gain" ? tdee * 1.1 : tdee;
  const rounded = Math.round(adjusted / 50) * 50;
  return Math.max(CALORIE_FLOOR, rounded);
}

/** Estimated daily water intake (ml) — 35 ml/kg guideline, rounded to 100 ml. */
export function waterTargetMl(weightKg: number): number {
  return Math.round((weightKg * 35) / 100) * 100;
}

export type MacroSplit = { protein_g: number; carbs_g: number; fat_g: number };

// ---------------------------------------------------------------------------
// Recipe macro rollups from ingredient_catalog data (spec §5.1 step 6).
// ---------------------------------------------------------------------------

export type CatalogNutrition = {
  default_unit: "g" | "ml" | "unit";
  grams_per_unit: number | null; // required when default_unit === "unit"
  kcal_per_100: number | null;
  protein_per_100: number | null;
  carbs_per_100: number | null;
  fat_per_100: number | null;
};

export type RecipeIngredientInput = {
  slug: string;
  qty: number; // for servingsBase servings
  unit: "g" | "ml" | "unit";
};

export type RecipeMacros = {
  kcal_per_serving: number;
  protein_g: number;
  carbs_g: number;
  fat_g: number;
};

/** Edible grams for one recipe ingredient, or null when not derivable. */
export function ingredientGrams(
  ing: RecipeIngredientInput,
  cat: CatalogNutrition,
): number | null {
  if (ing.unit === "unit") {
    return cat.grams_per_unit == null ? null : ing.qty * cat.grams_per_unit;
  }
  // ml treated as g for per-100 nutrition values (standard approximation).
  return ing.qty;
}

/**
 * Per-serving macros for a recipe, computed strictly from catalog data.
 * Returns null when any ingredient lacks the data needed (unknown slug,
 * missing kcal, or unit-based item without grams_per_unit) — callers must
 * treat that as "unknown", never invent values (audit C4).
 */
export function computeRecipeMacros(
  ingredients: RecipeIngredientInput[],
  catalog: ReadonlyMap<string, CatalogNutrition>,
  servingsBase = 2,
): RecipeMacros | null {
  let kcal = 0;
  let protein = 0;
  let carbs = 0;
  let fat = 0;

  for (const ing of ingredients) {
    const cat = catalog.get(ing.slug);
    if (!cat || cat.kcal_per_100 == null) return null;
    const grams = ingredientGrams(ing, cat);
    if (grams == null) return null;
    const factor = grams / 100;
    kcal += cat.kcal_per_100 * factor;
    protein += (cat.protein_per_100 ?? 0) * factor;
    carbs += (cat.carbs_per_100 ?? 0) * factor;
    fat += (cat.fat_per_100 ?? 0) * factor;
  }

  return {
    kcal_per_serving: Math.round(kcal / servingsBase),
    protein_g: Math.round(protein / servingsBase),
    carbs_g: Math.round(carbs / servingsBase),
    fat_g: Math.round(fat / servingsBase),
  };
}

/**
 * Macro split for a calorie target. Protein share rises for muscle_gain and
 * weight_loss (satiety/retention); fat fixed at 30%; carbs take the rest.
 * 4 kcal/g protein & carbs, 9 kcal/g fat.
 */
export function macroSplit(kcal: number, goal: PrimaryGoal): MacroSplit {
  const proteinPct =
    goal === "muscle_gain" ? 0.3 : goal === "weight_loss" ? 0.28 : 0.22;
  const fatPct = 0.3;
  const carbsPct = 1 - proteinPct - fatPct;
  return {
    protein_g: Math.round((kcal * proteinPct) / 4),
    carbs_g: Math.round((kcal * carbsPct) / 4),
    fat_g: Math.round((kcal * fatPct) / 9),
  };
}
