// Deterministic grocery-list builder (spec §6). Pure functions — the LLM never
// does this arithmetic. Scale → consolidate → round up to purchasable amounts →
// group by aisle, with pantry staples separated out.

export type Unit = "g" | "ml" | "unit";

/** Fixed aisle render order (spec §6). */
export const AISLE_ORDER = [
  "verduleria",
  "carniceria",
  "pescaderia",
  "fiambreria",
  "lacteos",
  "panaderia",
  "almacen",
  "congelados",
  "bebidas",
  "otros",
] as const;

export type Aisle = (typeof AISLE_ORDER)[number];

/** One recipe ingredient as it appears in a planned meal. */
export type GroceryInput = {
  ingredientId: number;
  name: string;
  aisle: string;
  unit: Unit;
  isPantryStaple: boolean;
  qty: number; // quantity stored for servingsBase
  servings: number; // servings for this meal
  servingsBase: number; // servings the recipe qty is stored for
};

export type GroceryItem = {
  ingredientId: number;
  name: string;
  aisle: string;
  unit: Unit;
  qty: number; // consolidated + rounded to a purchasable amount
  isPantryStaple: boolean;
};

export type GrocerySection = { aisle: Aisle; items: GroceryItem[] };

export type GroceryList = {
  sections: GrocerySection[];
  staples: GroceryItem[];
};

/** Round up to a purchasable amount: g → next 50 (≥500 → next 100), ml → next 100, unit → ceil. */
export function roundUpPurchasable(qty: number, unit: Unit): number {
  if (unit === "unit") return Math.ceil(qty);
  if (unit === "ml") return Math.ceil(qty / 100) * 100;
  const step = qty >= 500 ? 100 : 50; // g
  return Math.ceil(qty / step) * step;
}

const byName = (a: GroceryItem, b: GroceryItem) =>
  a.name.localeCompare(b.name);

/**
 * Build the consolidated, aisle-grouped grocery list from a week's planned
 * meals. Leftover meals must be filtered out by the caller (they reuse an
 * earlier batch cook). Units are uniform per ingredient by construction.
 */
export function buildGroceryList(inputs: GroceryInput[]): GroceryList {
  const consolidated = new Map<number, GroceryItem>();

  for (const input of inputs) {
    const scaled = (input.qty * input.servings) / input.servingsBase;
    const existing = consolidated.get(input.ingredientId);
    if (existing) {
      existing.qty += scaled;
    } else {
      consolidated.set(input.ingredientId, {
        ingredientId: input.ingredientId,
        name: input.name,
        aisle: input.aisle,
        unit: input.unit,
        qty: scaled,
        isPantryStaple: input.isPantryStaple,
      });
    }
  }

  const items = [...consolidated.values()].map((item) => ({
    ...item,
    qty: roundUpPurchasable(item.qty, item.unit),
  }));

  const staples = items.filter((i) => i.isPantryStaple).sort(byName);

  const sections: GrocerySection[] = AISLE_ORDER.map((aisle) => ({
    aisle,
    items: items
      .filter((i) => !i.isPantryStaple && i.aisle === aisle)
      .sort(byName),
  })).filter((section) => section.items.length > 0);

  return { sections, staples };
}
