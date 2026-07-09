"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "@/i18n/navigation";
import { generateWeek } from "@/lib/ai/generate";
import { createClient, getProfile, requireUser } from "@/lib/supabase/server";
import { recipeIsSafe } from "@/lib/safety";
import { mondayOf, toDateString } from "@/lib/week";

/**
 * Real AI generation (Phase 4, spec §5.1): pre-filtered catalog → LLM →
 * validated (allergen barrier #2) → persisted. Clinical users never generate
 * (rule #6). On failure, redirects back with a user-facing error banner.
 */
export async function generateAiWeek(locale: string) {
  const user = await requireUser(locale);
  const profile = await getProfile();
  if (!profile || profile.clinical_flag) return;

  const supabase = await createClient();
  const outcome = await generateWeek(
    supabase,
    user.id,
    profile,
    locale === "en" ? "en" : "es",
  );

  revalidatePath(`/${locale}/plan`);
  if (!outcome.ok && outcome.reason !== "not_configured") {
    const error = outcome.reason === "invalid_output" ? "invalid" : "api";
    redirect({ href: { pathname: "/plan", query: { error } }, locale });
  }
}

/**
 * Demo stand-in for the (Phase 4) AI generation pipeline: builds a 7-day plan
 * for the current user from bank recipes in their language, honoring the
 * user's meals, allergens and diet (rule #1: safety enforced in code) and the
 * clinical gate (rule #6). Runs with the user's session, so RLS applies.
 */
export async function createDemoPlan(locale: string) {
  const user = await requireUser(locale);
  const profile = await getProfile();
  // No profile → onboarding pending; clinical flag → never generate (rule #6).
  if (!profile || profile.clinical_flag) return;

  const supabase = await createClient();
  const weekStart = toDateString(mondayOf());

  // Demo bank includes candidates: the seeded recipes are AI-labeled and
  // unreviewed, so nothing is promoted to `approved` yet.
  const { data: recipes, error: recipesError } = await supabase
    .from("recipes")
    .select("id, slot, allergens, diet_tags")
    .eq("language", locale)
    .in("status", ["approved", "candidate"]);
  if (recipesError) {
    console.error("[demo] recipes:", recipesError.message);
    return;
  }

  // Safety barrier: exclude recipes that conflict with declared allergens or
  // don't fit the diet type.
  const safe = (recipes ?? []).filter((r) =>
    recipeIsSafe(profile, {
      allergens: r.allergens ?? [],
      diet_tags: r.diet_tags ?? [],
    }),
  );

  const slots = (profile.meals_enabled?.length
    ? profile.meals_enabled
    : ["breakfast", "lunch", "dinner"]) as string[];

  const bySlot = new Map<string, string[]>();
  for (const r of safe) {
    const list = bySlot.get(r.slot) ?? [];
    list.push(r.id);
    bySlot.set(r.slot, list);
  }
  if (slots.every((slot) => !bySlot.get(slot)?.length)) return;

  // Reset any existing plan for the week (plan_meals cascade on delete).
  await supabase
    .from("plans")
    .delete()
    .eq("user_id", user.id)
    .eq("week_start", weekStart);

  const { data: plan, error: planError } = await supabase
    .from("plans")
    .insert({ user_id: user.id, week_start: weekStart, status: "active" })
    .select("id")
    .single();
  if (planError) console.error("[demo] plan insert:", planError.message);
  if (!plan) return;

  const servings = Math.max(1, Math.min(profile.household_size ?? 2, 10));
  const meals = [];
  for (let day = 0; day < 7; day++) {
    for (const slot of slots) {
      const options = bySlot.get(slot);
      if (!options?.length) continue;
      meals.push({
        plan_id: plan.id,
        day,
        slot,
        recipe_id: options[day % options.length],
        servings,
      });
    }
  }
  if (meals.length) {
    const { error: mealsError } = await supabase.from("plan_meals").insert(meals);
    if (mealsError) console.error("[demo] plan_meals insert:", mealsError.message);
  }

  revalidatePath(`/${locale}/plan`);
}
