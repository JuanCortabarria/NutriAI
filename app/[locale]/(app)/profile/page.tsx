import { getTranslations, setRequestLocale } from "next-intl/server";
import { LanguageToggle } from "@/components/auth/language-toggle";
import { SignOutButton } from "@/components/auth/sign-out-button";
import { Screen } from "@/components/layout/screen";
import { PageHeader } from "@/components/layout/page-header";
import { requireUser, createClient } from "@/lib/supabase/server";
import { mondayOf, toDateString } from "@/lib/week";
import type { LocaleParams } from "@/i18n/types";

export default async function ProfilePage({ params }: LocaleParams) {
  const { locale } = await params;
  setRequestLocale(locale);

  const user = await requireUser(locale);
  const supabase = await createClient();

  const [{ data: profileData }, { data: planData }] = await Promise.all([
    supabase
      .from("profiles")
      .select("birth_year, weight_kg, household_size, goals")
      .eq("id", user.id)
      .maybeSingle(),
    supabase
      .from("plans")
      .select("plan_meals(count)")
      .eq("user_id", user.id)
      .eq("week_start", toDateString(mondayOf()))
      .maybeSingle(),
  ]);

  const profile = profileData as {
    birth_year: number | null;
    weight_kg: number | null;
    household_size: number | null;
    goals: string[] | null;
  } | null;
  const plan = planData as { plan_meals: { count: number }[] } | null;

  const t = await getTranslations();

  // Demo fallbacks so the profile always shows pre-loaded info.
  const age = new Date().getFullYear() - (profile?.birth_year ?? 1993);
  const weight = profile?.weight_kg ?? 72;
  const household = profile?.household_size ?? 3;
  const goal = profile?.goals?.[0] ?? "balanced";
  const mealsCount = plan?.plan_meals?.[0]?.count ?? 0;
  const initial = user.email?.[0]?.toUpperCase() ?? "U";

  const about = [
    { emoji: "🎂", label: t("profile.age"), value: t("profile.ageValue", { count: age }) },
    { emoji: "⚖️", label: t("profile.weight"), value: t("profile.weightValue", { count: weight }) },
    { emoji: "👥", label: t("profile.household"), value: t("profile.householdValue", { count: household }) },
    { emoji: "🎯", label: t("profile.goal"), value: t(`goals.${goal}`) },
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
          <p className="truncate text-sm font-medium">{user.email}</p>
          <p className="text-xs text-muted-foreground">Nutri AI</p>
        </div>
      </div>

      {/* Your week */}
      <section
        className="animate-in fade-in slide-in-from-bottom-2 space-y-2"
        style={{ animationDelay: "60ms", animationFillMode: "both" }}
      >
        <h2 className="px-1 text-xs font-medium uppercase tracking-wide text-muted-foreground">
          {t("profile.weekSection")}
        </h2>
        <div className="rounded-2xl border border-primary/20 bg-primary/5 p-4">
          <p className="flex items-center gap-2 text-sm">
            <span aria-hidden>📈</span>
            <span className="font-medium">{t("profile.lastWeek")}</span>
          </p>
          <p className="mt-1 text-base font-semibold text-foreground">
            {t("profile.lastWeekValue")}
          </p>
          <p className="mt-3 flex items-center gap-1.5 text-sm text-muted-foreground">
            <span aria-hidden>🍽️</span>
            <span className="font-semibold text-foreground">{mealsCount}</span>
            {t("profile.mealsPlanned")}
          </p>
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
            <div
              key={row.label}
              className="flex items-center gap-3 px-4 py-3"
            >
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
        <p className="px-1 text-xs text-muted-foreground">
          {t("profile.editHint")}
        </p>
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
