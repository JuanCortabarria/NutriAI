import { getTranslations, setRequestLocale } from "next-intl/server";
import { ShoppingCart } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { Screen } from "@/components/layout/screen";
import { PageHeader } from "@/components/layout/page-header";
import { EmptyState } from "@/components/empty-state";
import { GroceryList } from "@/components/grocery-list";
import { requireUser, createClient } from "@/lib/supabase/server";
import { buildGroceryList, type GroceryInput, type Unit } from "@/lib/grocery";
import { mondayOf, toDateString } from "@/lib/week";
import type { LocaleParams } from "@/i18n/types";

type CatalogRow = {
  id: number;
  name_es: string;
  name_en: string;
  aisle: string;
  is_pantry_staple: boolean;
};
type RecipeIngredientRow = {
  qty: number;
  unit: Unit;
  ingredient_catalog: CatalogRow | null;
};
type MealRow = {
  servings: number;
  is_leftover: boolean;
  recipes: {
    servings_base: number;
    recipe_ingredients: RecipeIngredientRow[];
  } | null;
};

export default async function GroceriesPage({ params }: LocaleParams) {
  const { locale } = await params;
  setRequestLocale(locale);

  const user = await requireUser(locale);
  const supabase = await createClient();

  const { data } = await supabase
    .from("plans")
    .select(
      "id, plan_meals(servings, is_leftover, recipes(servings_base, recipe_ingredients(qty, unit, ingredient_catalog(id, name_es, name_en, aisle, is_pantry_staple))))",
    )
    .eq("user_id", user.id)
    .eq("week_start", toDateString(mondayOf()))
    .maybeSingle();
  const plan = data as { id: string; plan_meals: MealRow[] } | null;

  const t = await getTranslations();

  const inputs: GroceryInput[] = [];
  for (const meal of plan?.plan_meals ?? []) {
    if (meal.is_leftover || !meal.recipes) continue;
    for (const ri of meal.recipes.recipe_ingredients) {
      const c = ri.ingredient_catalog;
      if (!c) continue;
      inputs.push({
        ingredientId: c.id,
        name: locale === "es" ? c.name_es : c.name_en,
        aisle: c.aisle,
        unit: ri.unit,
        isPantryStaple: c.is_pantry_staple,
        qty: ri.qty,
        servings: meal.servings,
        servingsBase: meal.recipes.servings_base,
      });
    }
  }

  const { sections, staples } = buildGroceryList(inputs);

  if (!plan || (sections.length === 0 && staples.length === 0)) {
    return (
      <Screen>
        <PageHeader title={t("groceries.title")} />
        <EmptyState
          icon={ShoppingCart}
          title={t("groceries.emptyTitle")}
          description={t("groceries.emptyDescription")}
          action={
            <Link
              href="/plan"
              className="inline-flex h-10 items-center rounded-lg bg-primary px-5 text-sm font-medium text-primary-foreground shadow-sm transition-transform hover:bg-primary-dark active:scale-95"
            >
              {t("groceries.goToPlan")}
            </Link>
          }
        />
      </Screen>
    );
  }

  return (
    <Screen>
      <PageHeader
        title={t("groceries.title")}
        description={t("groceries.subtitle")}
      />
      <GroceryList planId={plan.id} sections={sections} staples={staples} />
    </Screen>
  );
}
