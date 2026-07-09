import { getTranslations, setRequestLocale } from "next-intl/server";
import { CalendarDays, ChevronRight, Clock } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { Screen } from "@/components/layout/screen";
import { PageHeader } from "@/components/layout/page-header";
import { EmptyState } from "@/components/empty-state";
import { ClinicalReferral } from "@/components/clinical-referral";
import { Disclaimer } from "@/components/disclaimer";
import { GenerateAiButton } from "@/components/generate-ai-button";
import { RecommendedRecipes } from "@/components/recommended-recipes";
import type { RecipeCardData } from "@/components/recipe-card";
import { Button } from "@/components/ui/button";
import { recipeIsSafe } from "@/lib/safety";
import { requireUser, createClient, getProfile } from "@/lib/supabase/server";
import { addDays, mondayOf, toDateString, todayIndex } from "@/lib/week";
import { recipeVisual } from "@/lib/recipe-visual";
import { createDemoPlan, generateAiWeek } from "./actions";

const SLOT_ORDER = ["breakfast", "lunch", "dinner", "snack"] as const;

type MealRow = {
  day: number;
  slot: string;
  servings: number;
  recipe_id: string;
  recipes: { id: string; title: string; prep_minutes: number } | null;
};
type PlanRow = { id: string; plan_meals: MealRow[] };

export default async function PlanPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ error?: string }>;
}) {
  const { locale } = await params;
  const { error: genError } = await searchParams;
  setRequestLocale(locale);

  const user = await requireUser(locale);
  const profile = await getProfile();
  const t0 = await getTranslations();

  // Clinical gate (rule #6): users flagged in the health interview never get
  // a generated plan — they get professional guidance instead.
  if (profile?.clinical_flag) {
    return (
      <Screen>
        <PageHeader title={t0("plan.title")} />
        <ClinicalReferral />
      </Screen>
    );
  }

  const supabase = await createClient();
  const weekStart = mondayOf();

  const { data } = await supabase
    .from("plans")
    .select(
      "id, plan_meals(day, slot, servings, recipe_id, recipes(id, title, prep_minutes))",
    )
    .eq("user_id", user.id)
    .eq("week_start", toDateString(weekStart))
    .maybeSingle();
  const plan = data as PlanRow | null;

  const { data: recData } = await supabase
    .from("recipes")
    .select("id, title, slot, prep_minutes, kcal_per_serving, diet_tags, allergens")
    .eq("language", locale)
    .in("status", ["approved", "candidate"])
    .order("prep_minutes", { ascending: true })
    .limit(16);
  // Recommendations honor the same safety rules as the plan itself.
  const recommended = ((recData ?? []) as (RecipeCardData & { allergens: string[] })[])
    .filter((r) =>
      profile
        ? recipeIsSafe(profile, {
            allergens: r.allergens ?? [],
            diet_tags: r.diet_tags ?? [],
          })
        : true,
    )
    .slice(0, 8);

  const t = t0;
  const loadSample = createDemoPlan.bind(null, locale);
  const generateAi = generateAiWeek.bind(null, locale);
  const aiEnabled = Boolean(process.env.ANTHROPIC_API_KEY);

  const errorBanner = genError ? (
    <div
      role="alert"
      className="rounded-2xl border border-danger/40 bg-danger/5 p-4 text-sm"
    >
      <span aria-hidden>⚠️ </span>
      {genError === "invalid" ? t("plan.genErrorInvalid") : t("plan.genErrorApi")}
    </div>
  ) : null;

  if (!plan || plan.plan_meals.length === 0) {
    return (
      <Screen>
        <PageHeader title={t("plan.title")} description={t("plan.weekLabel")} />
        {errorBanner}
        <EmptyState
          icon={CalendarDays}
          title={t("plan.emptyTitle")}
          description={t("plan.emptyDescription")}
          action={
            <div className="flex flex-col items-center gap-2.5">
              {aiEnabled ? (
                <form action={generateAi}>
                  <GenerateAiButton />
                </form>
              ) : null}
              <form action={loadSample}>
                <Button
                  type="submit"
                  variant={aiEnabled ? "outline" : "default"}
                  className={
                    aiEnabled
                      ? undefined
                      : "bg-primary text-primary-foreground shadow-sm transition-transform hover:bg-primary-dark active:scale-95"
                  }
                >
                  {t("plan.loadSample")}
                </Button>
              </form>
            </div>
          }
        />
        <RecommendedRecipes recipes={recommended} />
        <div className="mt-auto pt-6">
          <Disclaimer />
        </div>
      </Screen>
    );
  }

  const dayFormat = new Intl.DateTimeFormat(locale, {
    weekday: "long",
    day: "numeric",
    month: "short",
  });
  const today = todayIndex(weekStart);

  const days = Array.from({ length: 7 }, (_, day) => ({
    day,
    date: addDays(weekStart, day),
    meals: plan.plan_meals
      .filter((m) => m.day === day)
      .sort(
        (a, b) =>
          SLOT_ORDER.indexOf(a.slot as (typeof SLOT_ORDER)[number]) -
          SLOT_ORDER.indexOf(b.slot as (typeof SLOT_ORDER)[number]),
      ),
  })).filter((d) => d.meals.length > 0);

  return (
    <Screen>
      <PageHeader
        title={t("plan.title")}
        description={t("plan.weekLabel")}
        action={
          aiEnabled ? (
            <form action={generateAi}>
              <GenerateAiButton small />
            </form>
          ) : (
            <form action={loadSample}>
              <Button type="submit" variant="outline" size="sm">
                {t("plan.reshuffle")}
              </Button>
            </form>
          )
        }
      />

      {errorBanner}

      <div className="flex flex-col gap-6">
        {days.map(({ day, date, meals }, index) => (
          <section
            key={day}
            className="animate-in fade-in slide-in-from-bottom-2 flex flex-col gap-2.5"
            style={{ animationDelay: `${index * 70}ms`, animationFillMode: "both" }}
          >
            <div className="flex items-center gap-2 px-1">
              <h2 className="text-sm font-semibold capitalize text-foreground">
                {dayFormat.format(date)}
              </h2>
              {day === today ? (
                <span className="rounded-full bg-primary/10 px-2 py-0.5 text-[11px] font-medium text-primary">
                  {t("plan.today")}
                </span>
              ) : null}
            </div>

            <ul className="flex flex-col gap-2">
              {meals.map((meal) => {
                const { emoji, gradient } = recipeVisual(
                  meal.slot,
                  meal.recipes?.title ?? "",
                );
                return (
                  <li key={`${day}-${meal.slot}`}>
                    <Link
                      href={`/recipe/${meal.recipe_id}`}
                      className="flex items-center gap-3 rounded-2xl border border-border bg-card p-3.5 transition-all hover:border-primary/40 hover:shadow-sm active:scale-[0.99]"
                    >
                      <span
                        className="flex size-12 shrink-0 items-center justify-center rounded-xl text-2xl"
                        style={{ backgroundImage: gradient }}
                        aria-hidden
                      >
                        {emoji}
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="text-xs font-medium text-muted-foreground">
                          {t(`slots.${meal.slot}`)}
                        </p>
                        <p className="truncate font-medium text-foreground">
                          {meal.recipes?.title}
                        </p>
                        {meal.recipes ? (
                          <p className="mt-0.5 flex items-center gap-1 text-xs text-muted-foreground">
                            <Clock className="size-3.5" aria-hidden />
                            {meal.recipes.prep_minutes} min
                          </p>
                        ) : null}
                      </div>
                      <ChevronRight
                        className="size-5 shrink-0 text-muted-foreground"
                        aria-hidden
                      />
                    </Link>
                  </li>
                );
              })}
            </ul>
          </section>
        ))}
      </div>

      <RecommendedRecipes recipes={recommended} />

      <div className="pt-2">
        <Disclaimer />
      </div>
    </Screen>
  );
}
