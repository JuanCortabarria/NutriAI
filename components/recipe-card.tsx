import { useTranslations } from "next-intl";
import { Clock } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { recipeVisual } from "@/lib/recipe-visual";

export type RecipeCardData = {
  id: string;
  title: string;
  slot: string;
  prep_minutes: number;
  kcal_per_serving: number | null;
  diet_tags: string[] | null;
};

const DIETS = ["vegan", "vegetarian", "pescatarian", "omnivore"];

/** Compact recipe card for carousels and grids. Links to the recipe detail. */
export function RecipeCard({ recipe }: { recipe: RecipeCardData }) {
  const t = useTranslations("diets");
  const { emoji, gradient } = recipeVisual(recipe.slot, recipe.title);
  const diet = recipe.diet_tags?.find((tag) => DIETS.includes(tag));

  return (
    <Link
      href={`/recipe/${recipe.id}`}
      className="flex w-44 shrink-0 snap-start flex-col overflow-hidden rounded-2xl border border-border bg-card shadow-sm transition-all hover:border-primary/40 hover:shadow-md active:scale-[0.99]"
    >
      <div
        className="relative flex h-24 items-center justify-center text-4xl"
        style={{ backgroundImage: gradient }}
        aria-hidden
      >
        {emoji}
        {recipe.kcal_per_serving ? (
          <span className="absolute bottom-1.5 right-1.5 rounded-full bg-white/90 px-2 py-0.5 text-[11px] font-semibold tabular-nums text-primary-dark">
            {recipe.kcal_per_serving} kcal
          </span>
        ) : null}
      </div>
      <div className="flex flex-1 flex-col gap-1.5 p-3">
        <p className="line-clamp-2 text-sm font-medium leading-snug text-foreground">
          {recipe.title}
        </p>
        <div className="mt-auto flex items-center gap-2 text-xs text-muted-foreground">
          <span className="flex items-center gap-1">
            <Clock className="size-3.5" aria-hidden />
            {recipe.prep_minutes} min
          </span>
          {diet ? (
            <span className="rounded-full bg-primary/10 px-2 py-0.5 text-[10px] font-medium text-primary-dark">
              {t(diet)}
            </span>
          ) : null}
        </div>
      </div>
    </Link>
  );
}
