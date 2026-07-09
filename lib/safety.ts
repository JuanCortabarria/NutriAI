// Food-safety rules enforced in code, never only in prompts (rule #1).
// Pure, unit-tested helpers shared by plan building, screens and (later)
// the AI validation pipeline in lib/ai/validate.ts.

/** Canonical allergen keys (see initial_schema + interview_fields migrations). */
export const ALLERGEN_KEYS = [
  "gluten",
  "lactose",
  "milk-protein",
  "egg",
  "nuts",
  "peanut",
  "fish",
  "shellfish",
  "soy",
  "sesame",
] as const;

/** Allergens in `recipe` that the user declared — non-empty means DO NOT serve. */
export function allergenConflicts(
  userAllergens: readonly string[],
  recipeAllergens: readonly string[],
): string[] {
  if (!userAllergens.length || !recipeAllergens.length) return [];
  return recipeAllergens.filter((a) => userAllergens.includes(a));
}

/** Diet tags acceptable for each diet type (subset semantics: vegan ⊂ vegetarian…). */
const DIET_ALLOWED: Record<string, readonly string[] | null> = {
  omnivore: null, // everything allowed
  vegetarian: ["vegan", "vegetarian"],
  vegan: ["vegan"],
  pescatarian: ["vegan", "vegetarian", "pescatarian"],
};

/** Whether a recipe (by its diet_tags) fits the user's diet type. */
export function dietAllows(
  dietType: string,
  recipeDietTags: readonly string[],
): boolean {
  const allowed = DIET_ALLOWED[dietType];
  if (allowed === null || allowed === undefined) return true;
  return recipeDietTags.some((tag) => allowed.includes(tag));
}

/** Combined check used when picking recipes for a user. */
export function recipeIsSafe(
  profile: { allergens: readonly string[]; diet_type: string },
  recipe: { allergens: readonly string[]; diet_tags: readonly string[] },
): boolean {
  return (
    allergenConflicts(profile.allergens, recipe.allergens).length === 0 &&
    dietAllows(profile.diet_type, recipe.diet_tags)
  );
}
