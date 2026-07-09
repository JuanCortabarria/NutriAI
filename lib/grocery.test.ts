import { describe, expect, it } from "vitest";
import { buildGroceryList, roundUpPurchasable, type GroceryInput } from "./grocery";

const input = (over: Partial<GroceryInput>): GroceryInput => ({
  ingredientId: 1,
  name: "Ingrediente",
  aisle: "almacen",
  unit: "g",
  isPantryStaple: false,
  qty: 100,
  servings: 2,
  servingsBase: 2,
  ...over,
});

describe("roundUpPurchasable", () => {
  it("rounds grams up to the next 50, then 100 at/above 500", () => {
    expect(roundUpPurchasable(120, "g")).toBe(150);
    expect(roundUpPurchasable(150, "g")).toBe(150);
    expect(roundUpPurchasable(510, "g")).toBe(600);
  });
  it("rounds ml up to the next 100 and units up to the ceil", () => {
    expect(roundUpPurchasable(250, "ml")).toBe(300);
    expect(roundUpPurchasable(1.2, "unit")).toBe(2);
  });
});

describe("buildGroceryList", () => {
  it("scales by servings / servingsBase before rounding", () => {
    const { sections } = buildGroceryList([
      input({ qty: 100, servings: 4, servingsBase: 2 }), // 200 g
    ]);
    expect(sections[0].items[0].qty).toBe(200);
  });

  it("consolidates the same ingredient across meals", () => {
    const { sections } = buildGroceryList([
      input({ ingredientId: 7, name: "Arroz", qty: 150 }),
      input({ ingredientId: 7, name: "Arroz", qty: 150 }),
    ]);
    expect(sections[0].items).toHaveLength(1);
    expect(sections[0].items[0].qty).toBe(300);
  });

  it("separates pantry staples from the aisle sections", () => {
    const { sections, staples } = buildGroceryList([
      input({ ingredientId: 1, name: "Sal", isPantryStaple: true, unit: "g", qty: 5 }),
      input({ ingredientId: 2, name: "Tomate", aisle: "verduleria", unit: "unit", qty: 2 }),
    ]);
    expect(staples.map((s) => s.name)).toEqual(["Sal"]);
    expect(sections.every((s) => s.items.every((i) => !i.isPantryStaple))).toBe(true);
  });

  it("groups by aisle in the fixed order", () => {
    const { sections } = buildGroceryList([
      input({ ingredientId: 1, name: "Fideos", aisle: "almacen", qty: 100 }),
      input({ ingredientId: 2, name: "Lechuga", aisle: "verduleria", unit: "unit", qty: 1 }),
      input({ ingredientId: 3, name: "Nalga", aisle: "carniceria", qty: 100 }),
    ]);
    expect(sections.map((s) => s.aisle)).toEqual([
      "verduleria",
      "carniceria",
      "almacen",
    ]);
  });
});
