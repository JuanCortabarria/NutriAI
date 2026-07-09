"use server";

import { revalidatePath } from "next/cache";
import { createClient, requireUser } from "@/lib/supabase/server";
import { mondayOf, toDateString } from "@/lib/week";

const SLOTS = ["breakfast", "lunch", "dinner"] as const;

/**
 * Demo stand-in for the (Phase 4) AI generation pipeline: builds a 7-day plan
 * for the current user from the approved bank recipes in their language.
 * Runs with the user's session, so every write respects RLS.
 */
export async function createDemoPlan(locale: string) {
  const user = await requireUser(locale);
  const supabase = await createClient();

  // plans.user_id references profiles — ensure the profile row exists.
  // Demo: pre-fill sample personal info so the Profile screen has data to show
  // until the onboarding wizard (Phase 3) writes the real values.
  const { error: profileError } = await supabase.from("profiles").upsert(
    {
      id: user.id,
      language: locale,
      birth_year: 1993,
      weight_kg: 72,
      height_cm: 175,
      household_size: 3,
      goals: ["balanced", "save_time"],
      sex: "male",
      activity_level: "moderate",
    },
    { onConflict: "id" },
  );
  if (profileError) console.error("[demo] profile upsert:", profileError.message);

  const weekStart = toDateString(mondayOf());

  const { data: recipes, error: recipesError } = await supabase
    .from("recipes")
    .select("id, slot")
    .eq("language", locale)
    .eq("status", "approved");
  if (recipesError) console.error("[demo] recipes:", recipesError.message);

  const bySlot = new Map<string, string[]>();
  for (const r of recipes ?? []) {
    const list = bySlot.get(r.slot) ?? [];
    list.push(r.id);
    bySlot.set(r.slot, list);
  }
  if (SLOTS.every((slot) => !bySlot.get(slot)?.length)) return;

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

  const meals = [];
  for (let day = 0; day < 7; day++) {
    for (const slot of SLOTS) {
      const options = bySlot.get(slot);
      if (!options?.length) continue;
      meals.push({
        plan_id: plan.id,
        day,
        slot,
        recipe_id: options[day % options.length],
        servings: 2,
      });
    }
  }
  if (meals.length) {
    const { error: mealsError } = await supabase.from("plan_meals").insert(meals);
    if (mealsError) console.error("[demo] plan_meals insert:", mealsError.message);
  }

  revalidatePath(`/${locale}/plan`);
}
