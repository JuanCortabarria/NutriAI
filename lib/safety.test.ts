import { describe, expect, it } from "vitest";
import {
  allergenConflicts,
  dietAllows,
  ingredientAllowedForDiet,
  recipeIsSafe,
} from "./safety";

describe("ingredientAllowedForDiet", () => {
  it("vegan rejects meat, fish, dairy, egg and honey flags", () => {
    expect(ingredientAllowedForDiet("vegan", ["dairy"])).toBe(false);
    expect(ingredientAllowedForDiet("vegan", ["egg"])).toBe(false);
    expect(ingredientAllowedForDiet("vegan", [])).toBe(true);
  });
  it("vegetarian rejects meat/fish but allows dairy and egg", () => {
    expect(ingredientAllowedForDiet("vegetarian", ["meat"])).toBe(false);
    expect(ingredientAllowedForDiet("vegetarian", ["dairy", "egg"])).toBe(true);
  });
  it("pescatarian allows fish but not meat; omnivore allows all", () => {
    expect(ingredientAllowedForDiet("pescatarian", ["fish"])).toBe(true);
    expect(ingredientAllowedForDiet("pescatarian", ["meat"])).toBe(false);
    expect(ingredientAllowedForDiet("omnivore", ["meat", "dairy"])).toBe(true);
  });
});

describe("allergenConflicts", () => {
  it("returns the offending allergens", () => {
    expect(allergenConflicts(["lactose", "egg"], ["gluten", "lactose"])).toEqual([
      "lactose",
    ]);
  });
  it("is empty when there is no overlap", () => {
    expect(allergenConflicts(["nuts"], ["gluten"])).toEqual([]);
    expect(allergenConflicts([], ["gluten"])).toEqual([]);
  });
  it("treats milk-protein (APLV) as distinct from lactose", () => {
    expect(allergenConflicts(["milk-protein"], ["lactose"])).toEqual([]);
    expect(allergenConflicts(["milk-protein"], ["lactose", "milk-protein"])).toEqual([
      "milk-protein",
    ]);
  });
});

describe("dietAllows", () => {
  it("omnivore allows everything, including untagged recipes", () => {
    expect(dietAllows("omnivore", [])).toBe(true);
  });
  it("vegetarian rejects untagged (meat) recipes and accepts vegan ones", () => {
    expect(dietAllows("vegetarian", [])).toBe(false);
    expect(dietAllows("vegetarian", ["vegan"])).toBe(true);
    expect(dietAllows("vegetarian", ["vegetarian"])).toBe(true);
  });
  it("vegan rejects vegetarian-only recipes", () => {
    expect(dietAllows("vegan", ["vegetarian"])).toBe(false);
    expect(dietAllows("vegan", ["vegan", "vegetarian"])).toBe(true);
  });
  it("unknown diet types fail open (treated as omnivore)", () => {
    expect(dietAllows("keto", [])).toBe(true);
  });
});

describe("recipeIsSafe", () => {
  const profile = { allergens: ["lactose"], diet_type: "vegetarian" };
  it("blocks on allergen conflict even when the diet fits", () => {
    expect(
      recipeIsSafe(profile, { allergens: ["lactose"], diet_tags: ["vegetarian"] }),
    ).toBe(false);
  });
  it("blocks on diet mismatch even without allergens", () => {
    expect(recipeIsSafe(profile, { allergens: [], diet_tags: [] })).toBe(false);
  });
  it("passes when both rules pass (undeclared allergens are fine)", () => {
    expect(
      recipeIsSafe(profile, { allergens: ["egg"], diet_tags: ["vegan"] }),
    ).toBe(true); // egg is not among the user's declared allergens
  });
  it("passes a fully compatible recipe", () => {
    expect(
      recipeIsSafe(profile, { allergens: ["gluten"], diet_tags: ["vegan"] }),
    ).toBe(true);
  });
});
