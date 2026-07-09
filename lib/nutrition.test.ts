import { describe, expect, it } from "vitest";
import {
  bmrMifflinStJeor,
  calorieTarget,
  computeRecipeMacros,
  macroSplit,
  waterTargetMl,
  CALORIE_FLOOR,
  type CatalogNutrition,
} from "./nutrition";

describe("bmrMifflinStJeor", () => {
  it("computes the male formula (10w + 6.25h − 5a + 5)", () => {
    expect(
      bmrMifflinStJeor({ sex: "male", age: 30, weightKg: 80, heightCm: 180 }),
    ).toBe(1780);
  });
  it("computes the female formula (10w + 6.25h − 5a − 161)", () => {
    expect(
      bmrMifflinStJeor({ sex: "female", age: 25, weightKg: 60, heightCm: 165 }),
    ).toBeCloseTo(1345.25);
  });
  it("uses the midpoint constant for undisclosed sex", () => {
    expect(
      bmrMifflinStJeor({ sex: "other", age: 30, weightKg: 80, heightCm: 180 }),
    ).toBe(1697);
  });
});

describe("calorieTarget", () => {
  const body = { sex: "male" as const, age: 30, weightKg: 80, heightCm: 180 };
  it("applies activity and −15% for weight loss, rounded to 50", () => {
    // 1780 × 1.55 × 0.85 = 2345.15 → 2350
    expect(calorieTarget(body, "moderate", "weight_loss")).toBe(2350);
  });
  it("applies +10% for muscle gain", () => {
    // 1780 × 1.55 × 1.1 = 3034.9 → 3050
    expect(calorieTarget(body, "moderate", "muscle_gain")).toBe(3050);
  });
  it("uses maintenance for other goals", () => {
    // 1780 × 1.2 = 2136 → 2150
    expect(calorieTarget(body, "sedentary", "balanced")).toBe(2150);
  });
  it("never goes below the 1400 kcal floor", () => {
    const small = { sex: "female" as const, age: 60, weightKg: 45, heightCm: 150 };
    expect(calorieTarget(small, "sedentary", "weight_loss")).toBe(CALORIE_FLOOR);
  });
});

describe("waterTargetMl", () => {
  it("estimates 35 ml/kg rounded to 100 ml", () => {
    expect(waterTargetMl(70)).toBe(2500); // 2450 → 2500
    expect(waterTargetMl(80)).toBe(2800);
  });
});

describe("computeRecipeMacros", () => {
  const catalog = new Map<string, CatalogNutrition>([
    ["arroz", { default_unit: "g", grams_per_unit: null, kcal_per_100: 130, protein_per_100: 2.7, carbs_per_100: 28, fat_per_100: 0.3 }],
    ["huevo", { default_unit: "unit", grams_per_unit: 50, kcal_per_100: 155, protein_per_100: 13, carbs_per_100: 1.1, fat_per_100: 11 }],
    ["misterio", { default_unit: "unit", grams_per_unit: null, kcal_per_100: 100, protein_per_100: 1, carbs_per_100: 1, fat_per_100: 1 }],
  ]);

  it("computes per-serving macros from catalog per-100 values", () => {
    // 200 g arroz (260 kcal) + 2 huevos = 100 g (155 kcal) → 415 kcal / 2 servings
    const m = computeRecipeMacros(
      [
        { slug: "arroz", qty: 200, unit: "g" },
        { slug: "huevo", qty: 2, unit: "unit" },
      ],
      catalog,
    );
    expect(m).toEqual({ kcal_per_serving: 208, protein_g: 9, carbs_g: 29, fat_g: 6 });
  });

  it("returns null for unknown slugs (never invents values)", () => {
    expect(computeRecipeMacros([{ slug: "nope", qty: 100, unit: "g" }], catalog)).toBeNull();
  });

  it("returns null when a unit item lacks grams_per_unit", () => {
    expect(
      computeRecipeMacros([{ slug: "misterio", qty: 1, unit: "unit" }], catalog),
    ).toBeNull();
  });
});

describe("macroSplit", () => {
  it("splits calories into grams (4/4/9 kcal per g)", () => {
    const m = macroSplit(2000, "balanced");
    expect(m).toEqual({ protein_g: 110, carbs_g: 240, fat_g: 67 });
  });
  it("raises protein for muscle gain", () => {
    expect(macroSplit(2000, "muscle_gain").protein_g).toBeGreaterThan(
      macroSplit(2000, "balanced").protein_g,
    );
  });
});
