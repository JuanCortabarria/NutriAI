"use server";

import { z } from "zod";
import { redirect } from "@/i18n/navigation";
import { createClient, requireUser } from "@/lib/supabase/server";
import { calorieTarget, type ActivityLevel, type Sex } from "@/lib/nutrition";
import { ALLERGEN_KEYS } from "@/lib/safety";

const GOAL_KEYS = [
  "weight_loss",
  "muscle_gain",
  "balanced",
  "eat_better",
  "save_money",
  "save_time",
  "family",
  "energy",
  "variety",
  "protein",
  "lunchbox",
] as const;

const CONDITION_KEYS = [
  "diabetes",
  "hypertension",
  "cholesterol",
  "hypothyroid",
  "kidney",
  "digestive",
  "pregnancy",
  "ed_history",
  "medication",
] as const;

const OnboardingSchema = z.object({
  firstName: z.string().trim().max(60).optional().default(""),
  age: z.number().int().min(16).max(100),
  sex: z.enum(["female", "male", "other"]),
  goals: z.array(z.enum(GOAL_KEYS)).min(1).max(4),
  conditions: z.array(z.enum(CONDITION_KEYS)).max(9),
  allergens: z.array(z.enum(ALLERGEN_KEYS)).max(10),
  dietType: z.enum(["omnivore", "vegetarian", "vegan", "pescatarian"]),
  dislikes: z.array(z.string().regex(/^[a-z0-9-]+$/)).max(30),
  cookingTime: z.enum(["quick", "medium", "elaborate"]),
  householdSize: z.number().int().min(1).max(10),
  budgetWeekly: z.number().positive().max(10_000_000).nullable(),
  mealsEnabled: z
    .array(z.enum(["breakfast", "lunch", "dinner", "snack"]))
    .min(1),
  skillLevel: z.enum(["beginner", "intermediate", "advanced"]),
  mealPrep: z.boolean(),
  lunchboxNeeded: z.boolean(),
  activityLevel: z.enum(["sedentary", "light", "moderate", "high"]),
  habits: z.object({
    breakfast: z.boolean(),
    water: z.enum(["low", "ok", "high"]),
    sugary: z.enum(["no", "sometimes", "daily"]),
    eat_out: z.enum(["rarely", "weekly", "often"]),
  }),
  weightKg: z.number().min(30).max(300).nullable(),
  heightCm: z.number().min(120).max(230).nullable(),
});

export type OnboardingPayload = z.infer<typeof OnboardingSchema>;

/**
 * Persists the interview into the profile. Server-side rules:
 * - any diagnosed condition → clinical_flag = true (blocks generation, rule #6)
 * - calorie_target computed here (Mifflin-St Jeor, floor 1400) — never client-trusted
 */
export async function completeOnboarding(
  locale: string,
  raw: unknown,
  editing = false,
) {
  const user = await requireUser(locale);
  const data = OnboardingSchema.parse(raw);

  const clinicalFlag = data.conditions.length > 0;
  const primaryGoal = data.goals[0];
  const needsBody = data.goals.some(
    (g) => g === "weight_loss" || g === "muscle_gain",
  );

  let target: number | null = null;
  if (needsBody && data.weightKg && data.heightCm) {
    target = calorieTarget(
      {
        sex: data.sex as Sex,
        age: data.age,
        weightKg: data.weightKg,
        heightCm: data.heightCm,
      },
      data.activityLevel as ActivityLevel,
      primaryGoal,
    );
  }

  const supabase = await createClient();
  const { error } = await supabase.from("profiles").upsert(
    {
      id: user.id,
      language: locale,
      first_name: data.firstName || null,
      birth_year: new Date().getFullYear() - data.age,
      sex: data.sex,
      goals: data.goals,
      conditions: data.conditions,
      clinical_flag: clinicalFlag,
      allergens: data.allergens,
      diet_type: data.dietType,
      dislikes: data.dislikes,
      cooking_time: data.cookingTime,
      household_size: data.householdSize,
      budget_weekly: data.budgetWeekly,
      meals_enabled: data.mealsEnabled,
      skill_level: data.skillLevel,
      meal_prep: data.mealPrep,
      lunchbox_needed: data.lunchboxNeeded,
      activity_level: data.activityLevel,
      habits: data.habits,
      weight_kg: data.weightKg,
      height_cm: data.heightCm,
      calorie_target: target,
      updated_at: new Date().toISOString(),
    },
    { onConflict: "id" },
  );
  if (error) {
    console.error("[onboarding] profile upsert failed:", error.message);
    throw new Error("profile_save_failed");
  }

  redirect({ href: editing ? "/profile" : "/plan", locale });
}
