import { useTranslations } from "next-intl";
import { RecipeCard, type RecipeCardData } from "@/components/recipe-card";

/** Horizontal, edge-to-edge carousel of recipe cards. */
export function RecommendedRecipes({
  recipes,
}: {
  recipes: RecipeCardData[];
}) {
  const t = useTranslations("plan");
  if (recipes.length === 0) return null;

  return (
    <section className="space-y-3">
      <h2 className="font-serif text-lg font-semibold text-foreground">
        {t("recommended")}
      </h2>
      <div className="-mx-5 flex snap-x gap-3 overflow-x-auto px-5 pb-1 [-ms-overflow-style:none] [scrollbar-width:none]">
        {recipes.map((recipe) => (
          <RecipeCard key={recipe.id} recipe={recipe} />
        ))}
      </div>
    </section>
  );
}
