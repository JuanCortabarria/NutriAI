import { getTranslations, setRequestLocale } from "next-intl/server";
import { notFound } from "next/navigation";
import { ArrowLeft, Clock } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { Screen } from "@/components/layout/screen";
import { Disclaimer } from "@/components/disclaimer";
import { MacroTiles } from "@/components/macros";
import { MealActions } from "@/components/meal-actions";
import { requireUser, createClient, getProfile } from "@/lib/supabase/server";
import { allergenConflicts } from "@/lib/safety";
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
  allergens: string[] | null;
  source: string;
  status: string;
  recipe_ingredients: IngredientRow[];
};

const unitLabel = (unit: string) => (unit === "unit" ? "u" : unit);

export default async function RecipePage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string; id: string }>;
  searchParams: Promise<{ meal?: string }>;
}) {
  const { locale, id } = await params;
  const { meal: mealParam } = await searchParams;
  setRequestLocale(locale);

  await requireUser(locale);
  const profile = await getProfile();
  const supabase = await createClient();

  // Meal context (when opened from this week's plan): enables rate + cooked.
  type PlanMealContext = { id: string; rating: 1 | -1 | null; cooked: boolean };
  let planMeal: PlanMealContext | null = null;
  if (mealParam) {
    const { data: mealData } = await supabase
      .from("plan_meals")
      .select("id, rating, cooked")
      .eq("id", mealParam)
      .eq("recipe_id", id)
      .maybeSingle(); // RLS: owner only
    planMeal = (mealData as PlanMealContext | null) ?? null;
  }

  const { data } = await supabase
    .from("recipes")
    .select(
      "id, title, slot, prep_minutes, servings_base, kcal_per_serving, protein_g, carbs_g, fat_g, steps, allergens, source, status, recipe_ingredients(qty, unit, ingredient_catalog(name_es, name_en))",
    )
    .eq("id", id)
    .maybeSingle();
  const recipe = data as RecipeRow | null;
  if (!recipe) notFound();

  // Safety alert (rule #1): flag any overlap with the user's declared allergens.
  const conflicts = allergenConflicts(
    profile?.allergens ?? [],
    recipe.allergens ?? [],
  );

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
        {/* Traceability (audit §6): make the recipe's provenance explicit. */}
        <p className="inline-flex items-center gap-1.5 rounded-full border border-border bg-card px-2.5 py-1 text-xs text-muted-foreground">
          {recipe.status === "approved"
            ? `✅ ${t("recipe.reviewedBadge")}`
            : `🤖 ${t("recipe.aiBadge")}`}
        </p>
      </header>

      {conflicts.length > 0 ? (
        <div
          role="alert"
          className="flex items-start gap-3 rounded-2xl border border-danger/40 bg-danger/5 p-4"
        >
          <span className="mt-0.5 text-lg" aria-hidden>
            ⚠️
          </span>
          <div className="text-sm">
            <p className="font-semibold text-danger">
              {t("recipe.allergenAlertTitle")}
            </p>
            <p className="mt-0.5 text-muted-foreground">
              {t("recipe.allergenAlertBody", {
                list: conflicts
                  .map((a) => t(`allergens.${a}`))
                  .join(", "),
              })}
            </p>
          </div>
        </div>
      ) : null}

      {planMeal ? (
        <MealActions
          locale={locale}
          planMealId={planMeal.id}
          rating={planMeal.rating}
          cooked={planMeal.cooked}
        />
      ) : null}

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
