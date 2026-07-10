// Schema + allergen + rules validation for generated weeks (spec §5.1 [4]).
//
// SAFETY-CRITICAL (rule #1): this is the second allergen barrier — every
// output slug is checked against the user's allergens/diet/dislikes in code,
// never only in prompts. Never weaken, bypass or "temporarily disable" this
// module; any change requires new fixture tests including allergen-violation
// fixtures (see validate.test.ts).
import type { GeneratedWeekT } from "./schemas";
import {
  computeRecipeMacros,
  type CatalogNutrition,
} from "@/lib/nutrition";

export type ValidationContext = {
  /** Every slug in the full ingredient_catalog. */
  catalogSlugs: ReadonlySet<string>;
  /**
   * Slugs the user must never receive: allergen conflicts, diet violations
   * and dislikes (the complement of the pre-filtered subset sent to the LLM).
   */
  forbiddenSlugs: ReadonlySet<string>;
  /** Bank recipe ids that were actually offered as candidates. */
  offeredBankIds: ReadonlySet<string>;
  /** kcal_per_serving for offered bank recipes (for the daily-kcal check). */
  bankKcal: ReadonlyMap<string, number | null>;
  /** prep_minutes for offered bank recipes (rule (d) applies to them too). */
  bankPrep: ReadonlyMap<string, number>;
  /** Minutes cap from profile.cooking_time (≤20 / ≤40 / 60+). */
  timeCapMinutes: number;
  /** Slots the user enabled (breakfast/lunch/dinner/snack). */
  mealsEnabled: readonly string[];
  /** Daily calorie target, or null to skip the kcal check. */
  calorieTarget: number | null;
  /** Catalog nutrition for computing new-recipe kcal (rule #2). */
  catalogNutrition: ReadonlyMap<string, CatalogNutrition>;
};

export type ValidationResult =
  | { ok: true }
  | { ok: false; errors: string[] };

const WEEKEND_DAYS = new Set([5, 6]); // Saturday, Sunday (0 = Monday)
const KCAL_TOLERANCE = 0.15;

export function validateGeneratedWeek(
  week: GeneratedWeekT,
  ctx: ValidationContext,
): ValidationResult {
  const errors: string[] = [];

  // Structural: 7 distinct days 0..6 (array length enforced by schema).
  const dayNumbers = new Set(week.days.map((d) => d.day));
  if (dayNumbers.size !== 7) {
    errors.push("days must cover 0..6 exactly once");
  }

  const enabled = new Set(ctx.mealsEnabled);
  const mealIndex = new Map<string, GeneratedWeekT["days"][number]["meals"][number]>();

  for (const day of week.days) {
    const seenSlots = new Set<string>();
    for (const meal of day.meals) {
      if (seenSlots.has(meal.slot)) {
        errors.push(`day ${day.day}: duplicate slot "${meal.slot}"`);
      }
      seenSlots.add(meal.slot);
      if (!enabled.has(meal.slot)) {
        errors.push(`day ${day.day}: slot "${meal.slot}" is not enabled for this user`);
      }
      mealIndex.set(`${day.day}:${meal.slot}`, meal);
    }
    for (const slot of ctx.mealsEnabled) {
      if (!seenSlots.has(slot)) {
        errors.push(`day ${day.day}: missing enabled slot "${slot}"`);
      }
    }
  }

  for (const day of week.days) {
    for (const meal of day.meals) {
      const where = `day ${day.day} ${meal.slot}`;

      if (meal.kind === "bank") {
        // (c) bank ids must come from the offered candidates.
        if (!ctx.offeredBankIds.has(meal.bank_recipe_id)) {
          errors.push(`${where}: bank_recipe_id ${meal.bank_recipe_id} was not offered`);
        } else {
          // (d) applies to bank meals too: candidates are pre-filtered to
          // ≤ cap+10, but the +10 allowance is only valid for weekend dinners.
          const prep = ctx.bankPrep.get(meal.bank_recipe_id);
          const bonus =
            meal.slot === "dinner" && WEEKEND_DAYS.has(day.day) ? 10 : 0;
          if (prep != null && prep > ctx.timeCapMinutes + bonus) {
            errors.push(
              `${where}: bank recipe prep ${prep}' exceeds cap ${ctx.timeCapMinutes + bonus}'`,
            );
          }
        }
      }

      if (meal.kind === "new") {
        // (b) every ingredient slug ∈ catalog AND ∉ forbidden.
        for (const ing of meal.recipe.ingredients) {
          if (!ctx.catalogSlugs.has(ing.slug)) {
            errors.push(`${where}: unknown ingredient slug "${ing.slug}"`);
          } else if (ctx.forbiddenSlugs.has(ing.slug)) {
            errors.push(
              `${where}: ingredient "${ing.slug}" violates the user's allergens/diet/dislikes`,
            );
          }
        }
        // (d) prep time cap; dinner may exceed by 10' on weekends.
        const bonus =
          meal.slot === "dinner" && WEEKEND_DAYS.has(day.day) ? 10 : 0;
        if (meal.recipe.prep_minutes > ctx.timeCapMinutes + bonus) {
          errors.push(
            `${where}: prep_minutes ${meal.recipe.prep_minutes} exceeds cap ${ctx.timeCapMinutes + bonus}`,
          );
        }
      }

      if (meal.kind === "leftover") {
        const ref = mealIndex.get(`${meal.leftover_of.day}:${meal.leftover_of.slot}`);
        if (!ref || ref.kind === "leftover") {
          errors.push(`${where}: leftover_of does not reference a cooked meal`);
        } else if (
          meal.leftover_of.day > day.day ||
          (meal.leftover_of.day === day.day && meal.leftover_of.slot === meal.slot)
        ) {
          errors.push(`${where}: leftover_of must reference an earlier meal`);
        }
      }
    }
  }

  // (e) daily kcal within target ±15%, computed from the catalog — never
  // trusted from the LLM (rule #2). Skipped when data is incomplete.
  if (ctx.calorieTarget != null && errors.length === 0) {
    for (const day of week.days) {
      let dayKcal = 0;
      let complete = true;
      for (const meal of day.meals) {
        const kcal = mealKcal(meal, mealIndex, ctx);
        if (kcal == null) {
          complete = false;
          break;
        }
        dayKcal += kcal;
      }
      if (!complete) continue;
      const lo = ctx.calorieTarget * (1 - KCAL_TOLERANCE);
      const hi = ctx.calorieTarget * (1 + KCAL_TOLERANCE);
      if (dayKcal < lo || dayKcal > hi) {
        errors.push(
          `day ${day.day}: ${Math.round(dayKcal)} kcal is outside target ${ctx.calorieTarget} ±15%`,
        );
      }
    }
  }

  return errors.length === 0 ? { ok: true } : { ok: false, errors };
}

function mealKcal(
  meal: GeneratedWeekT["days"][number]["meals"][number],
  mealIndex: ReadonlyMap<string, GeneratedWeekT["days"][number]["meals"][number]>,
  ctx: ValidationContext,
): number | null {
  if (meal.kind === "bank") return ctx.bankKcal.get(meal.bank_recipe_id) ?? null;
  if (meal.kind === "new") {
    const macros = computeRecipeMacros(meal.recipe.ingredients, ctx.catalogNutrition);
    return macros?.kcal_per_serving ?? null;
  }
  // leftover → kcal of the referenced cooked meal
  const ref = mealIndex.get(`${meal.leftover_of.day}:${meal.leftover_of.slot}`);
  if (!ref || ref.kind === "leftover") return null;
  return mealKcal(ref, mealIndex, ctx);
}
