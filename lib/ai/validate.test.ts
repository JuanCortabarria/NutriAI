// Fixture tests for the generation validator (rule #1: any change to
// validate.ts requires fixture tests including allergen-violation fixtures).
import { describe, expect, it } from "vitest";
import { GeneratedWeek, type GeneratedWeekT, type GeneratedMealT } from "./schemas";
import { validateGeneratedWeek, type ValidationContext } from "./validate";
import type { CatalogNutrition } from "@/lib/nutrition";

// --- fixtures -------------------------------------------------------------

const nutrition = (kcal: number): CatalogNutrition => ({
  default_unit: "g",
  grams_per_unit: null,
  kcal_per_100: kcal,
  protein_per_100: 5,
  carbs_per_100: 10,
  fat_per_100: 3,
});

const BANK_ID = "b0000000-0000-4000-8000-000000000001";

function makeCtx(over: Partial<ValidationContext> = {}): ValidationContext {
  return {
    catalogSlugs: new Set(["arroz", "lenteja", "leche", "pollo"]),
    forbiddenSlugs: new Set(["leche"]), // user is lactose-allergic
    offeredBankIds: new Set([BANK_ID]),
    bankKcal: new Map([[BANK_ID, 500]]),
    bankPrep: new Map([[BANK_ID, 30]]),
    timeCapMinutes: 40,
    mealsEnabled: ["lunch", "dinner"],
    calorieTarget: null,
    catalogNutrition: new Map([
      ["arroz", nutrition(130)],
      ["lenteja", nutrition(116)],
      ["leche", nutrition(42)],
      ["pollo", nutrition(165)],
    ]),
    ...over,
  };
}

const newMeal = (slot: "lunch" | "dinner", slugs: string[], prep = 30): GeneratedMealT => ({
  kind: "new",
  slot,
  recipe: {
    title: "Receta de prueba",
    steps: ["Paso uno.", "Paso dos."],
    prep_minutes: prep,
    ingredients: slugs.map((slug) => ({ slug, qty: 100, unit: "g" as const })),
  },
});

const bankMeal = (slot: "lunch" | "dinner", id = BANK_ID): GeneratedMealT => ({
  kind: "bank",
  slot,
  bank_recipe_id: id,
});

/** A structurally valid week: bank lunch + new dinner every day. */
function makeWeek(mutate?: (week: GeneratedWeekT) => void): GeneratedWeekT {
  const week: GeneratedWeekT = {
    days: Array.from({ length: 7 }, (_, day) => ({
      day,
      meals: [bankMeal("lunch"), newMeal("dinner", ["arroz", "lenteja"])],
    })),
  };
  mutate?.(week);
  return GeneratedWeek.parse(week); // fixtures must themselves be schema-valid
}

// --- tests ----------------------------------------------------------------

describe("validateGeneratedWeek", () => {
  it("accepts a fully valid week", () => {
    expect(validateGeneratedWeek(makeWeek(), makeCtx())).toEqual({ ok: true });
  });

  it("REJECTS a recipe containing a user allergen (critical fixture)", () => {
    const week = makeWeek((w) => {
      w.days[2].meals[1] = newMeal("dinner", ["arroz", "leche"]);
    });
    const res = validateGeneratedWeek(week, makeCtx());
    expect(res.ok).toBe(false);
    if (!res.ok) {
      expect(res.errors.join()).toContain('"leche" violates');
    }
  });

  it("rejects unknown ingredient slugs (hallucinations)", () => {
    const week = makeWeek((w) => {
      w.days[0].meals[1] = newMeal("dinner", ["arroz", "quinoa-magica"]);
    });
    const res = validateGeneratedWeek(week, makeCtx());
    expect(res.ok).toBe(false);
    if (!res.ok) expect(res.errors.join()).toContain("unknown ingredient");
  });

  it("rejects bank ids that were not offered", () => {
    const week = makeWeek((w) => {
      w.days[1].meals[0] = bankMeal("lunch", "a0000000-0000-4000-8000-00000000dead");
    });
    const res = validateGeneratedWeek(week, makeCtx());
    expect(res.ok).toBe(false);
    if (!res.ok) expect(res.errors.join()).toContain("was not offered");
  });

  it("enforces the prep-time cap, allowing +10' for weekend dinners", () => {
    // 48' dinner on Wednesday (day 2) → over the 40' cap
    const weekday = makeWeek((w) => {
      w.days[2].meals[1] = newMeal("dinner", ["arroz", "lenteja"], 48);
    });
    expect(validateGeneratedWeek(weekday, makeCtx()).ok).toBe(false);

    // 48' dinner on Saturday (day 5) → within cap+10
    const weekend = makeWeek((w) => {
      w.days[5].meals[1] = newMeal("dinner", ["arroz", "lenteja"], 48);
    });
    expect(validateGeneratedWeek(weekend, makeCtx()).ok).toBe(true);
  });

  it("enforces the time cap on BANK meals too (weekday vs weekend dinner)", () => {
    // A 48' bank recipe was legitimately offered (≤ cap+10) but may only be
    // used as a weekend dinner.
    const ctx = makeCtx({ bankPrep: new Map([[BANK_ID, 48]]) });
    const weekdayLunch = makeWeek(); // bank lunch every day, incl. weekdays
    const res = validateGeneratedWeek(weekdayLunch, ctx);
    expect(res.ok).toBe(false);
    if (!res.ok) expect(res.errors.join()).toContain("bank recipe prep 48'");

    // Same recipe as Saturday dinner only → allowed.
    const weekendDinner = makeWeek((w) => {
      for (const d of w.days) {
        d.meals = [
          newMeal("lunch", ["arroz", "lenteja"]),
          d.day === 5 ? bankMeal("dinner") : newMeal("dinner", ["arroz", "lenteja"]),
        ];
      }
    });
    expect(validateGeneratedWeek(weekendDinner, ctx).ok).toBe(true);
  });

  it("rejects duplicate and missing enabled slots", () => {
    const dup = makeWeek((w) => {
      w.days[3].meals = [bankMeal("lunch"), bankMeal("lunch"), newMeal("dinner", ["arroz", "lenteja"])];
    });
    const res = validateGeneratedWeek(dup, makeCtx());
    expect(res.ok).toBe(false);
    if (!res.ok) expect(res.errors.join()).toContain("duplicate slot");

    const missing = makeWeek((w) => {
      w.days[4].meals = [bankMeal("lunch")]; // no dinner
    });
    const res2 = validateGeneratedWeek(missing, makeCtx());
    expect(res2.ok).toBe(false);
    if (!res2.ok) expect(res2.errors.join()).toContain('missing enabled slot "dinner"');
  });

  it("rejects leftovers that reference a later or nonexistent meal", () => {
    const week = makeWeek((w) => {
      w.days[1].meals[1] = {
        kind: "leftover",
        slot: "dinner",
        leftover_of: { day: 6, slot: "dinner" }, // future meal
      };
    });
    const res = validateGeneratedWeek(week, makeCtx());
    expect(res.ok).toBe(false);
    if (!res.ok) expect(res.errors.join()).toContain("earlier meal");
  });

  it("checks daily kcal against the target ±15% using catalog math", () => {
    // bank lunch 500 kcal + new dinner (100g arroz + 100g lenteja = 246 kcal / 2 = 123)
    // → 623 kcal/day. Target 600 → within ±15% (510..690). Target 900 → outside.
    const ok = validateGeneratedWeek(makeWeek(), makeCtx({ calorieTarget: 600 }));
    expect(ok.ok).toBe(true);

    const bad = validateGeneratedWeek(makeWeek(), makeCtx({ calorieTarget: 900 }));
    expect(bad.ok).toBe(false);
    if (!bad.ok) expect(bad.errors.join()).toContain("outside target 900");
  });
});
