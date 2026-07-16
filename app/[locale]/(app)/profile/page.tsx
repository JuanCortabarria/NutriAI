import { getTranslations, setRequestLocale } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { LanguageToggle } from "@/components/auth/language-toggle";
import { SignOutButton } from "@/components/auth/sign-out-button";
import { Screen } from "@/components/layout/screen";
import { PageHeader } from "@/components/layout/page-header";
import { requireUser, createClient, getProfile } from "@/lib/supabase/server";
import { mondayOf, toDateString } from "@/lib/week";
import type { LocaleParams } from "@/i18n/types";

export default async function ProfilePage({ params }: LocaleParams) {
  const { locale } = await params;
  setRequestLocale(locale);

  const user = await requireUser(locale);
  const profile = await getProfile();
  const supabase = await createClient();

  // This week: meals with cooked/rating per day, + check-in presence.
  const { data: planData } = await supabase
    .from("plans")
    .select("plan_meals(day, cooked, rating), weekly_feedback(plan_id)")
    .eq("user_id", user.id)
    .eq("week_start", toDateString(mondayOf()))
    .maybeSingle();
  type WeekData = {
    plan_meals: { day: number; cooked: boolean; rating: number | null }[];
    weekly_feedback: { plan_id: string } | null;
  };
  const week = (planData as WeekData | null) ?? null;
  const weekMeals = week?.plan_meals ?? [];
  const mealsCount = weekMeals.length;
  const cookedCount = weekMeals.filter((m) => m.cooked).length;
  const likesCount = weekMeals.filter((m) => m.rating === 1).length;
  const cookedDays = new Set(weekMeals.filter((m) => m.cooked).map((m) => m.day));
  const checkinDone = Boolean(week?.weekly_feedback);

  // Lifetime totals (RLS scopes both queries to this user).
  const [{ count: totalWeeks }, { count: totalCooked }] = await Promise.all([
    supabase.from("plans").select("id", { count: "exact", head: true }),
    supabase
      .from("plan_meals")
      .select("id", { count: "exact", head: true })
      .eq("cooked", true),
  ]);

  const t = await getTranslations();
  const weekStart = mondayOf();
  const dayNarrow = new Intl.DateTimeFormat(locale, { weekday: "narrow" });
  const dayLetters = Array.from({ length: 7 }, (_, i) => {
    const d = new Date(weekStart);
    d.setDate(d.getDate() + i);
    return dayNarrow.format(d);
  });

  // Real values only — no invented data. Missing → em dash.
  const age = profile?.birth_year
    ? new Date().getFullYear() - profile.birth_year
    : null;
  const primaryGoal = profile?.goals?.[0] ?? null;
  const displayName = profile?.first_name || user.email;
  const initial = (profile?.first_name || user.email || "U")[0]!.toUpperCase();

  const about = [
    {
      emoji: "🎂",
      label: t("profile.age"),
      value: age ? t("profile.ageValue", { count: age }) : "—",
    },
    {
      emoji: "⚖️",
      label: t("profile.weight"),
      value: profile?.weight_kg
        ? t("profile.weightValue", { count: profile.weight_kg })
        : "—",
    },
    {
      emoji: "👥",
      label: t("profile.household"),
      value: profile?.household_size
        ? t("profile.householdValue", { count: profile.household_size })
        : "—",
    },
    {
      emoji: "🎯",
      label: t("profile.goal"),
      value: primaryGoal ? t(`goals.${primaryGoal}`) : "—",
    },
  ];

  return (
    <Screen>
      <PageHeader title={t("profile.title")} />

      {/* Account */}
      <div className="animate-in fade-in slide-in-from-bottom-2 flex items-center gap-3 rounded-2xl border border-border bg-card p-4">
        <div className="flex size-12 items-center justify-center rounded-full bg-primary/10 text-lg font-semibold text-primary">
          {initial}
        </div>
        <div className="min-w-0">
          <p className="truncate text-sm font-medium">{displayName}</p>
          <p className="truncate text-xs text-muted-foreground">{user.email}</p>
        </div>
      </div>

      {/* Your week — real numbers only */}
      <section
        className="animate-in fade-in slide-in-from-bottom-2 space-y-2"
        style={{ animationDelay: "60ms", animationFillMode: "both" }}
      >
        <h2 className="px-1 text-xs font-medium uppercase tracking-wide text-muted-foreground">
          {t("profile.weekSection")}
        </h2>
        <div className="grid grid-cols-2 gap-2">
          <div className="rounded-2xl border border-border bg-card p-4">
            <p className="text-2xl font-semibold tabular-nums text-foreground">
              {mealsCount}
            </p>
            <p className="mt-0.5 text-xs text-muted-foreground">
              🍽️ {t("profile.mealsPlanned")}
            </p>
          </div>
          <div className="rounded-2xl border border-border bg-card p-4">
            <p className="text-2xl font-semibold tabular-nums text-foreground">
              {profile?.calorie_target ?? "—"}
            </p>
            <p className="mt-0.5 text-xs text-muted-foreground">
              🎯 {t("profile.calorieTarget")}
            </p>
          </div>
        </div>

        {/* Cooking progress — real data from plan_meals */}
        {mealsCount > 0 ? (
          <div className="rounded-2xl border border-border bg-card p-4">
            <div className="flex items-center justify-between text-sm font-medium">
              <span>
                👨‍🍳 {t("profile.cookedOfMeals", { cooked: cookedCount, total: mealsCount })}
              </span>
              {likesCount > 0 ? (
                <span className="tabular-nums text-muted-foreground">
                  👍 {likesCount}
                </span>
              ) : null}
            </div>
            <div className="mt-2 h-2 overflow-hidden rounded-full bg-muted">
              <div
                className="h-full rounded-full bg-primary transition-all duration-500"
                style={{ width: `${mealsCount ? Math.round((cookedCount / mealsCount) * 100) : 0}%` }}
              />
            </div>
            <div className="mt-3 flex justify-between" aria-label={t("profile.cookedDays")}>
              {dayLetters.map((letter, day) => (
                <span
                  key={day}
                  className={
                    "flex size-8 items-center justify-center rounded-full text-xs font-medium uppercase transition-colors " +
                    (cookedDays.has(day)
                      ? "bg-primary text-primary-foreground"
                      : "bg-muted text-muted-foreground")
                  }
                >
                  {letter}
                </span>
              ))}
            </div>
          </div>
        ) : null}
      </section>

      {/* Lifetime progress */}
      <section
        className="animate-in fade-in slide-in-from-bottom-2 space-y-2"
        style={{ animationDelay: "90ms", animationFillMode: "both" }}
      >
        <h2 className="px-1 text-xs font-medium uppercase tracking-wide text-muted-foreground">
          {t("profile.totalsSection")}
        </h2>
        <div className="divide-y divide-border overflow-hidden rounded-2xl border border-border bg-card">
          <div className="flex items-center gap-3 px-4 py-3">
            <span className="text-lg" aria-hidden>📅</span>
            <span className="flex-1 text-sm text-muted-foreground">
              {t("profile.totalWeeks")}
            </span>
            <span className="text-sm font-medium tabular-nums">{totalWeeks ?? 0}</span>
          </div>
          <div className="flex items-center gap-3 px-4 py-3">
            <span className="text-lg" aria-hidden>🍳</span>
            <span className="flex-1 text-sm text-muted-foreground">
              {t("profile.totalCooked")}
            </span>
            <span className="text-sm font-medium tabular-nums">{totalCooked ?? 0}</span>
          </div>
          <div className="flex items-center gap-3 px-4 py-3">
            <span className="text-lg" aria-hidden>📝</span>
            <span className="flex-1 text-sm text-muted-foreground">
              {t("profile.checkinLabel")}
            </span>
            {checkinDone ? (
              <span className="text-sm font-medium text-primary">
                {t("profile.checkinDone")}
              </span>
            ) : (
              <Link
                href="/checkin"
                className="text-sm font-medium text-coach underline underline-offset-2"
              >
                {t("profile.checkinPending")}
              </Link>
            )}
          </div>
        </div>
      </section>

      {/* About you */}
      <section
        className="animate-in fade-in slide-in-from-bottom-2 space-y-2"
        style={{ animationDelay: "120ms", animationFillMode: "both" }}
      >
        <h2 className="px-1 text-xs font-medium uppercase tracking-wide text-muted-foreground">
          {t("profile.aboutSection")}
        </h2>
        <div className="divide-y divide-border overflow-hidden rounded-2xl border border-border bg-card">
          {about.map((row) => (
            <div key={row.label} className="flex items-center gap-3 px-4 py-3">
              <span className="text-lg" aria-hidden>
                {row.emoji}
              </span>
              <span className="flex-1 text-sm text-muted-foreground">
                {row.label}
              </span>
              <span className="text-sm font-medium text-foreground">
                {row.value}
              </span>
            </div>
          ))}
        </div>
        <Link
          href={{ pathname: "/onboarding", query: { edit: "1" } }}
          className="inline-flex h-10 items-center gap-1.5 rounded-lg border border-border bg-card px-4 text-sm font-medium transition-colors hover:border-primary/40 hover:text-primary"
        >
          ✏️ {t("profile.editButton")}
        </Link>
      </section>

      {/* Preferences */}
      <section
        className="animate-in fade-in slide-in-from-bottom-2 space-y-2"
        style={{ animationDelay: "180ms", animationFillMode: "both" }}
      >
        <h2 className="px-1 text-xs font-medium uppercase tracking-wide text-muted-foreground">
          {t("profile.preferencesSection")}
        </h2>
        <div className="flex items-center justify-between rounded-2xl border border-border bg-card px-4 py-3">
          <span className="flex items-center gap-2 text-sm font-medium">
            <span aria-hidden>🌐</span>
            {t("profile.languageLabel")}
          </span>
          <LanguageToggle />
        </div>
      </section>

      <div className="pt-2">
        <SignOutButton locale={locale} />
      </div>
    </Screen>
  );
}
