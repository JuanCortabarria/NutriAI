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

  // Counter deltas — atomic RPC via service role (recipes are client
  // read-only, rule #4; the RPC is revoked from authenticated so clients
  // can't inflate votes and game the promotion job).
  const upDelta = (next === 1 ? 1 : 0) - (previous === 1 ? 1 : 0);
  const downDelta = (next === -1 ? 1 : 0) - (previous === -1 ? 1 : 0);
  if (upDelta !== 0 || downDelta !== 0) {
    const admin = createAdminClient();
    const { error: rpcError } = await admin.rpc("adjust_recipe_thumbs", {
      p_recipe_id: meal.recipe_id,
      p_up_delta: upDelta,
      p_down_delta: downDelta,
    });
    if (rpcError) console.error("[rate] thumbs rpc failed:", rpcError.message);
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
