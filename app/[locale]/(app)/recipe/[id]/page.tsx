import { getTranslations, setRequestLocale } from "next-intl/server";
import { notFound } from "next/navigation";
import { ArrowLeft, Clock } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { Screen } from "@/components/layout/screen";
import { Disclaimer } from "@/components/disclaimer";
import { MacroTiles } from "@/components/macros";
import { requireUser, createClient } from "@/lib/supabase/server";
import { recipeVisual } from "@/lib/recipe-visual";

type IngredientRow = {
  qty: number;
  unit: string;
  ingredient_catalog: { name_es: string; name_en: string } | null;
};
type RecipeRow = {
  id: string;
  title: string;
  slot: string;
  prep_minutes: number;
  servings_base: number;
  kcal_per_serving: number | null;
  protein_g: number | null;
  carbs_g: number | null;
  fat_g: number | null;
  steps: string[];
  recipe_ingredients: IngredientRow[];
};

const unitLabel = (unit: string) => (unit === "unit" ? "u" : unit);

export default async function RecipePage({
  params,
}: {
  params: Promise<{ locale: string; id: string }>;
}) {
  const { locale, id } = await params;
  setRequestLocale(locale);

  await requireUser(locale);
  const supabase = await createClient();

  const { data } = await supabase
    .from("recipes")
    .select(
      "id, title, slot, prep_minutes, servings_base, kcal_per_serving, protein_g, carbs_g, fat_g, steps, recipe_ingredients(qty, unit, ingredient_catalog(name_es, name_en))",
    )
    .eq("id", id)
    .maybeSingle();
  const recipe = data as RecipeRow | null;
  if (!recipe) notFound();

  const t = await getTranslations();
  const { emoji, gradient } = recipeVisual(recipe.slot, recipe.title);
  const hasMacros = [
    recipe.kcal_per_serving,
    recipe.protein_g,
    recipe.carbs_g,
    recipe.fat_g,
  ].some((value) => value != null);

  return (
    <Screen>
      <Link
        href="/plan"
        className="inline-flex w-fit items-center gap-1.5 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground"
      >
        <ArrowLeft className="size-4" aria-hidden />
        {t("common.back")}
      </Link>

      <div
        className="flex h-44 items-center justify-center rounded-2xl text-7xl shadow-sm"
        style={{ backgroundImage: gradient }}
        aria-hidden
      >
        {emoji}
      </div>

      <header className="space-y-2">
        <p className="text-sm font-medium text-primary">
          {t(`slots.${recipe.slot}`)}
        </p>
        <h1 className="font-serif text-2xl font-semibold tracking-tight text-balance">
          {recipe.title}
        </h1>
        <p className="flex items-center gap-1.5 text-sm text-muted-foreground">
          <Clock className="size-4" aria-hidden />
          {recipe.prep_minutes} min · {t("recipe.forServings", { count: recipe.servings_base })}
        </p>
      </header>

      {hasMacros ? (
        <section className="space-y-2">
          <p className="px-1 text-xs font-medium uppercase tracking-wide text-muted-foreground">
            {t("recipe.estimatedPerServing")}
          </p>
          <MacroTiles
            kcal={recipe.kcal_per_serving}
            protein={recipe.protein_g}
            carbs={recipe.carbs_g}
            fat={recipe.fat_g}
          />
        </section>
      ) : null}

      <section className="space-y-3">
        <h2 className="text-base font-semibold text-foreground">
          {t("recipe.ingredients")}
        </h2>
        <ul className="divide-y divide-border overflow-hidden rounded-2xl border border-border bg-card">
          {recipe.recipe_ingredients.map((item, i) => {
            const name =
              locale === "es"
                ? item.ingredient_catalog?.name_es
                : item.ingredient_catalog?.name_en;
            return (
              <li
                key={i}
                className="flex items-center justify-between gap-3 px-4 py-3 text-sm"
              >
                <span className="text-foreground">{name}</span>
                <span className="shrink-0 font-medium text-muted-foreground">
                  {item.qty} {unitLabel(item.unit)}
                </span>
              </li>
            );
          })}
        </ul>
      </section>

      <section className="space-y-3">
        <h2 className="text-base font-semibold text-foreground">
          {t("recipe.steps")}
        </h2>
        <ol className="flex flex-col gap-3">
          {recipe.steps.map((step, i) => (
            <li key={i} className="flex gap-3">
              <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-primary/10 text-xs font-semibold text-primary">
                {i + 1}
              </span>
              <p className="pt-0.5 text-sm text-foreground">{step}</p>
            </li>
          ))}
        </ol>
      </section>

      <div className="pt-2">
        <Disclaimer />
      </div>
    </Screen>
  );
}
