import { getTranslations, setRequestLocale } from "next-intl/server";
import { CalendarDays, Clock } from "lucide-react";
import { SwapMealSheet } from "@/components/swap-meal-sheet";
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
  id: string;
  day: number;
  slot: string;
  servings: number;
  recipe_id: string;
  recipes: {
    id: string;
    title: string;
    prep_minutes: number;
    kcal_per_serving: number | null;
  } | null;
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
      "id, plan_meals(id, day, slot, servings, recipe_id, recipes(id, title, prep_minutes, kcal_per_serving))",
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
    .limit(40);
  // Recommendations and swap alternatives honor the same safety rules as the
  // plan itself (rule #1).
  const safeBank = ((recData ?? []) as (RecipeCardData & { allergens: string[] })[])
    .filter((r) =>
      profile
        ? recipeIsSafe(profile, {
            allergens: r.allergens ?? [],
            diet_tags: r.diet_tags ?? [],
          })
        : true,
    );
  const recommended = safeBank.slice(0, 8);
  const alternativesBySlot = new Map<string, typeof safeBank>();
  for (const r of safeBank) {
    const list = alternativesBySlot.get(r.slot) ?? [];
    if (list.length < 6) list.push(r);
    alternativesBySlot.set(r.slot, list);
  }

  const t = t0;
  const loadSample = createDemoPlan.bind(null, locale);
  const generateAi = generateAiWeek.bind(null, locale);
  const aiEnabled = Boolean(process.env.ANTHROPIC_API_KEY);

  const rangeFmt = new Intl.DateTimeFormat(locale, { day: "numeric", month: "short" });
  const weekRange = `${rangeFmt.format(weekStart)} – ${rangeFmt.format(addDays(weekStart, 6))}`;
  const greeting = profile?.first_name
    ? t("plan.greeting", { name: profile.first_name })
    : undefined;
  const headerDescription = `${t("plan.weekLabel")} · ${weekRange}`;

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
        <PageHeader
          title={t("plan.title")}
          eyebrow={greeting}
          description={headerDescription}
        />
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

  // Per-person daily kcal (estimated) — only when every meal has catalog-
  // computed kcal; we never display invented numbers.
  const dayKcal = new Map<number, number | null>();
  for (const { day, meals } of days) {
    let sum = 0;
    let complete = meals.length > 0;
    for (const meal of meals) {
      const kcal = meal.recipes?.kcal_per_serving;
      if (kcal == null) {
        complete = false;
        break;
      }
      sum += kcal;
    }
    dayKcal.set(day, complete ? sum : null);
  }
  const kcalDays = [...dayKcal.values()].filter((v): v is number => v != null);
  const avgKcal = kcalDays.length
    ? Math.round(kcalDays.reduce((a, b) => a + b, 0) / kcalDays.length / 10) * 10
    : null;

  const summary = [
    { emoji: "🍽️", value: String(plan.plan_meals.length), label: t("plan.summaryMeals") },
    { emoji: "🔥", value: avgKcal ? String(avgKcal) : "—", label: t("plan.summaryAvg") },
    {
      emoji: "🎯",
      value: profile?.calorie_target ? String(profile.calorie_target) : "—",
      label: t("plan.summaryTarget"),
    },
  ];

  return (
    <Screen>
      <PageHeader
        title={t("plan.title")}
        eyebrow={greeting}
        description={headerDescription}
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

      {/* Week summary */}
      <div className="animate-in fade-in slide-in-from-bottom-2 grid grid-cols-3 gap-2">
        {summary.map((tile) => (
          <div
            key={tile.label}
            className="rounded-2xl border border-border bg-card px-2 py-3 text-center"
          >
            <p className="text-lg font-semibold tabular-nums text-foreground">
              <span className="mr-1 text-base" aria-hidden>
                {tile.emoji}
              </span>
              {tile.value}
            </p>
            <p className="mt-0.5 text-[11px] leading-tight text-muted-foreground">
              {tile.label}
            </p>
          </div>
        ))}
      </div>

      <div className="flex flex-col gap-6">
        {days.map(({ day, date, meals }, index) => (
          <section
            key={day}
            className="animate-in fade-in slide-in-from-bottom-2 flex flex-col gap-2.5"
            style={{ animationDelay: `${index * 70}ms`, animationFillMode: "both" }}
          >
            <div className="sticky top-0 z-20 -mx-5 flex items-center gap-2 border-b border-border/60 bg-background/95 px-6 py-2 backdrop-blur-sm">
              <h2 className="text-sm font-semibold capitalize text-foreground">
                {dayFormat.format(date)}
              </h2>
              {day === today ? (
                <span className="rounded-full bg-primary/10 px-2 py-0.5 text-[11px] font-medium text-primary">
                  {t("plan.today")}
                </span>
              ) : null}
              {dayKcal.get(day) != null ? (
                <span className="ml-auto text-xs font-medium tabular-nums text-muted-foreground">
                  {t("plan.dayKcal", { kcal: dayKcal.get(day) as number })}
                </span>
              ) : null}
            </div>

            <ul className="flex flex-col gap-2">
              {meals.map((meal) => {
                const { emoji, gradient } = recipeVisual(
                  meal.slot,
                  meal.recipes?.title ?? "",
                );
                const alternatives = (alternativesBySlot.get(meal.slot) ?? [])
                  .filter((a) => a.id !== meal.recipe_id)
                  .slice(0, 3)
                  .map((a) => ({
                    id: a.id,
                    title: a.title,
                    slot: a.slot,
                    prep_minutes: a.prep_minutes,
                    kcal_per_serving: a.kcal_per_serving,
                  }));
                return (
                  <li key={meal.id}>
                    <div className="flex items-center gap-1 rounded-2xl border border-border bg-card p-3.5 pr-2 transition-all hover:border-primary/40 hover:shadow-sm">
                      <Link
                        href={`/recipe/${meal.recipe_id}?meal=${meal.id}`}
                        className="flex min-w-0 flex-1 items-center gap-3 active:scale-[0.99]"
                      >
                        <span
                          className="flex size-12 shrink-0 items-center justify-center rounded-xl text-2xl"
                          style={{ backgroundImage: gradient }}
                          aria-hidden
                        >
                          {emoji}
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block text-xs font-medium text-muted-foreground">
                            {t(`slots.${meal.slot}`)}
                          </span>
                          <span className="block truncate font-medium text-foreground">
                            {meal.recipes?.title}
                          </span>
                          {meal.recipes ? (
                            <span className="mt-0.5 flex items-center gap-2.5 text-xs text-muted-foreground">
                              <span className="flex items-center gap-1">
                                <Clock className="size-3.5" aria-hidden />
                                {meal.recipes.prep_minutes} min
                              </span>
                              {meal.recipes.kcal_per_serving ? (
                                <span className="tabular-nums">
                                  {meal.recipes.kcal_per_serving} kcal
                                </span>
                              ) : null}
                            </span>
                          ) : null}
                        </span>
                      </Link>
                      <SwapMealSheet
                        locale={locale}
                        planMealId={meal.id}
                        slotLabel={t(`slots.${meal.slot}`)}
                        alternatives={alternatives}
                      />
                    </div>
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
