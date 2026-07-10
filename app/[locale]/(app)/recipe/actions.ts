"use server";

import { revalidatePath } from "next/cache";
import { createClient, requireUser } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";

/**
 * Rate a planned meal 👍/👎 (spec §7.4, feeds the bank promotion job).
 * plan_meals is RLS-scoped to the owner; the denormalized thumbs counters on
 * recipes are read-only to clients, so they're adjusted via the service role.
 */
export async function rateMeal(
  locale: string,
  planMealId: string,
  rating: 1 | -1,
) {
  await requireUser(locale);
  if (rating !== 1 && rating !== -1) return;

  const supabase = await createClient();
  const { data: meal } = await supabase
    .from("plan_meals")
    .select("id, recipe_id, rating")
    .eq("id", planMealId)
    .maybeSingle(); // RLS: owner only
  if (!meal) return;

  const previous = meal.rating as 1 | -1 | null;
  const next = previous === rating ? null : rating; // tap again to clear

  const { error } = await supabase
    .from("plan_meals")
    .update({ rating: next })
    .eq("id", planMealId);
  if (error) {
    console.error("[rate] update failed:", error.message);
    return;
  }

  // Counter deltas (service role — recipes are client read-only, rule #4).
  const admin = createAdminClient();
  const { data: recipe } = await admin
    .from("recipes")
    .select("thumbs_up, thumbs_down")
    .eq("id", meal.recipe_id)
    .single();
  if (recipe) {
    let up = recipe.thumbs_up as number;
    let down = recipe.thumbs_down as number;
    if (previous === 1) up = Math.max(0, up - 1);
    if (previous === -1) down = Math.max(0, down - 1);
    if (next === 1) up += 1;
    if (next === -1) down += 1;
    await admin
      .from("recipes")
      .update({ thumbs_up: up, thumbs_down: down })
      .eq("id", meal.recipe_id);
  }

  revalidatePath(`/${locale}/recipe/${meal.recipe_id}`);
}

/** Toggle "I cooked it" on a planned meal (spec §7.4). */
export async function toggleCooked(locale: string, planMealId: string) {
  await requireUser(locale);
  const supabase = await createClient();
  const { data: meal } = await supabase
    .from("plan_meals")
    .select("id, recipe_id, cooked")
    .eq("id", planMealId)
    .maybeSingle();
  if (!meal) return;

  await supabase
    .from("plan_meals")
    .update({ cooked: !meal.cooked })
    .eq("id", planMealId);
  revalidatePath(`/${locale}/recipe/${meal.recipe_id}`);
}
