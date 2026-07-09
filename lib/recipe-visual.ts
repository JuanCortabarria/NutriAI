// Visual placeholders for recipes: a food emoji + a soft gradient per slot
// (spec §3: "placeholder gradient per slot", no photos). All CSS/text, so it
// works offline in the PWA. The emoji is picked from the title for the demo
// bank, falling back to a generic per-slot emoji for AI-generated recipes.

const SLOT_GRADIENT: Record<string, string> = {
  breakfast: "linear-gradient(135deg, #fef3c7, #fed7aa)",
  lunch: "linear-gradient(135deg, #dcfce7, #a7f3d0)",
  dinner: "linear-gradient(135deg, #e0f2fe, #e0e7ff)",
  snack: "linear-gradient(135deg, #ffe4e6, #fbcfe8)",
};

const SLOT_EMOJI: Record<string, string> = {
  breakfast: "🍳",
  lunch: "🥗",
  dinner: "🍽️",
  snack: "🍎",
};

const KEYWORD_EMOJI: ReadonlyArray<readonly [RegExp, string]> = [
  [/avena|oat/i, "🥣"],
  [/palta|avocado/i, "🥑"],
  [/huevo|egg/i, "🍳"],
  [/pollo|chicken/i, "🍗"],
  [/fideo|pasta/i, "🍝"],
  [/lenteja|lentil/i, "🥘"],
  [/carne|beef|pure|mash/i, "🥩"],
  [/pescado|fish/i, "🐟"],
  [/ensalada|salad/i, "🥗"],
  [/arroz|rice/i, "🍚"],
  [/sopa|soup/i, "🍲"],
  [/banana/i, "🍌"],
];

export type RecipeVisual = { emoji: string; gradient: string };

export function recipeVisual(slot: string, title = ""): RecipeVisual {
  const gradient =
    SLOT_GRADIENT[slot] ?? "linear-gradient(135deg, #f1f5f9, #e2e8f0)";
  const match = KEYWORD_EMOJI.find(([re]) => re.test(title));
  const emoji = match?.[1] ?? SLOT_EMOJI[slot] ?? "🍽️";
  return { emoji, gradient };
}
