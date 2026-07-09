// Zod output schemas for plan generation (spec §5.3). The LLM responds via
// the API's structured-output mode with this schema; Zod remains the source
// of truth server-side (rule #3).
import { z } from "zod";

export const Slot = z.enum(["breakfast", "lunch", "dinner", "snack"]);
export type SlotT = z.infer<typeof Slot>;

export const NewRecipe = z.object({
  title: z.string().min(4),
  steps: z.array(z.string()).min(2).max(8),
  prep_minutes: z.number().int().positive(),
  ingredients: z
    .array(
      z.object({
        slug: z.string(), // validated against catalog post-parse (validate.ts)
        qty: z.number().positive(), // for 2 servings
        unit: z.enum(["g", "ml", "unit"]),
      }),
    )
    .min(2)
    .max(14),
});
export type NewRecipeT = z.infer<typeof NewRecipe>;

export const GeneratedWeek = z.object({
  days: z
    .array(
      z.object({
        day: z.number().int().min(0).max(6),
        meals: z.array(
          z.discriminatedUnion("kind", [
            z.object({
              kind: z.literal("bank"),
              slot: Slot,
              bank_recipe_id: z.string().uuid(),
            }),
            z.object({ kind: z.literal("new"), slot: Slot, recipe: NewRecipe }),
            z.object({
              kind: z.literal("leftover"),
              slot: Slot,
              leftover_of: z.object({ day: z.number(), slot: Slot }),
            }),
          ]),
        ),
      }),
    )
    .length(7),
  batch_cooking_notes: z.string().max(400).optional(),
});
export type GeneratedWeekT = z.infer<typeof GeneratedWeek>;
export type GeneratedMealT = GeneratedWeekT["days"][number]["meals"][number];
