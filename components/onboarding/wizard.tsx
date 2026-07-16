"use client";

import { useMemo, useState, useTransition } from "react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { ArrowLeft, ArrowRight, Baby, Loader2, User } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";
import {
  calorieTarget,
  macroSplit,
  waterTargetMl,
  type ActivityLevel,
  type Sex,
} from "@/lib/nutrition";
import { ALLERGEN_KEYS } from "@/lib/safety";
import type { Profile } from "@/lib/supabase/server";
import { completeOnboarding } from "@/app/[locale]/onboarding/actions";

const TOTAL_STEPS = 8;

const GOALS = [
  { key: "weight_loss", emoji: "⚖️" },
  { key: "muscle_gain", emoji: "💪" },
  { key: "eat_better", emoji: "🥗" },
  { key: "balanced", emoji: "🍽️" },
  { key: "save_money", emoji: "💰" },
  { key: "save_time", emoji: "⏱️" },
  { key: "family", emoji: "👨‍👩‍👧" },
  { key: "energy", emoji: "⚡" },
  { key: "variety", emoji: "🌈" },
  { key: "protein", emoji: "🍗" },
  { key: "lunchbox", emoji: "🎒" },
] as const;

const CONDITIONS = [
  "diabetes",
  "hypertension",
  "cholesterol",
  "hypothyroid",
  "kidney",
  "digestive",
  "pregnancy",
  "ed_history",
  "medication",
] as const;

const ALLERGEN_EMOJI: Record<string, string> = {
  gluten: "🌾",
  lactose: "🥛",
  "milk-protein": "🍼",
  egg: "🥚",
  nuts: "🌰",
  peanut: "🥜",
  fish: "🐟",
  shellfish: "🦐",
  soy: "🫘",
  sesame: "🫓",
};

type CatalogItem = { slug: string; name: string };

function Chip({
  selected,
  onClick,
  children,
  danger,
}: {
  selected: boolean;
  onClick: () => void;
  children: React.ReactNode;
  danger?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={selected}
      className={cn(
        "rounded-full border px-3.5 py-2 text-sm font-medium transition-all active:scale-95",
        selected
          ? danger
            ? "border-danger bg-danger text-white"
            : "border-primary bg-primary text-primary-foreground"
          : "border-border bg-card text-foreground hover:border-primary/40",
      )}
    >
      {children}
    </button>
  );
}

function toggle<T>(set: T[], value: T): T[] {
  return set.includes(value) ? set.filter((v) => v !== value) : [...set, value];
}

/** Accent-insensitive lowercase for search ("Ñoquis" matches "noquis"). */
function normalize(s: string): string {
  return s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
}

export function OnboardingWizard({
  locale,
  catalog,
  initial,
  editing = false,
}: {
  locale: string;
  catalog: CatalogItem[];
  /** Existing profile to prefill when editing (spec §7.8). */
  initial?: Profile | null;
  editing?: boolean;
}) {
  const t = useTranslations("onboarding");
  const tGoals = useTranslations("goals");
  const tAllergens = useTranslations("allergens");
  const tDiets = useTranslations("diets");
  const tSlots = useTranslations("slots");
  const [pending, startTransition] = useTransition();

  const habits = (initial?.habits ?? {}) as Record<string, unknown>;

  const [step, setStep] = useState(0);
  const [profileType, setProfileType] = useState<"adult" | "child">("adult");
  const [firstName, setFirstName] = useState(initial?.first_name ?? "");
  const [age, setAge] = useState(
    initial?.birth_year
      ? String(new Date().getFullYear() - initial.birth_year)
      : "",
  );
  const [sex, setSex] = useState<Sex | null>((initial?.sex as Sex) ?? null);
  const [goals, setGoals] = useState<string[]>(initial?.goals ?? []);
  const [conditions, setConditions] = useState<string[]>(
    initial?.conditions ?? [],
  );
  const [allergens, setAllergens] = useState<string[]>(initial?.allergens ?? []);
  const [dietType, setDietType] = useState(initial?.diet_type ?? "omnivore");
  const [dislikes, setDislikes] = useState<string[]>(initial?.dislikes ?? []);
  const [dislikeQuery, setDislikeQuery] = useState("");
  const [cookingTime, setCookingTime] = useState(
    initial?.cooking_time ?? "medium",
  );
  const [householdSize, setHouseholdSize] = useState(
    initial?.household_size ?? 2,
  );
  const [budget, setBudget] = useState(
    initial?.budget_weekly ? String(initial.budget_weekly) : "",
  );
  const [mealsEnabled, setMealsEnabled] = useState<string[]>(
    initial?.meals_enabled?.length
      ? initial.meals_enabled
      : ["breakfast", "lunch", "dinner"],
  );
  const [skillLevel, setSkillLevel] = useState(
    initial?.skill_level ?? "intermediate",
  );
  const [mealPrep, setMealPrep] = useState(initial?.meal_prep ?? false);
  const [lunchboxNeeded, setLunchboxNeeded] = useState(
    initial?.lunchbox_needed ?? false,
  );
  const [activityLevel, setActivityLevel] = useState<ActivityLevel>(
    (initial?.activity_level as ActivityLevel) ?? "moderate",
  );
  const [habitBreakfast, setHabitBreakfast] = useState(
    typeof habits.breakfast === "boolean" ? habits.breakfast : true,
  );
  const [habitWater, setHabitWater] = useState(
    typeof habits.water === "string" ? habits.water : "ok",
  );
  const [habitSugary, setHabitSugary] = useState(
    typeof habits.sugary === "string" ? habits.sugary : "sometimes",
  );
  const [habitEatOut, setHabitEatOut] = useState(
    typeof habits.eat_out === "string" ? habits.eat_out : "weekly",
  );
  const [weight, setWeight] = useState(
    initial?.weight_kg ? String(initial.weight_kg) : "",
  );
  const [height, setHeight] = useState(
    initial?.height_cm ? String(initial.height_cm) : "",
  );

  const ageNum = Number(age);
  const needsBody = goals.includes("weight_loss") || goals.includes("muscle_gain");
  const weightNum = Number(weight);
  const heightNum = Number(height);

  const preview = useMemo(() => {
    if (!needsBody || !sex || !ageNum || !weightNum || !heightNum) return null;
    const body = { sex, age: ageNum, weightKg: weightNum, heightCm: heightNum };
    const kcal = calorieTarget(body, activityLevel, goals[0]);
    return { kcal, macros: macroSplit(kcal, goals[0]), water: waterTargetMl(weightNum) };
  }, [needsBody, sex, ageNum, weightNum, heightNum, activityLevel, goals]);

  const stepValid = [
    profileType === "adult" && !!sex && ageNum >= 16 && ageNum <= 100,
    goals.length > 0,
    true,
    true,
    true,
    mealsEnabled.length > 0,
    true,
    !needsBody || (weightNum >= 30 && weightNum <= 300 && heightNum >= 120 && heightNum <= 230),
  ][step];

  function submit() {
    startTransition(async () => {
      try {
        await completeOnboarding(locale, {
          firstName,
          age: ageNum,
          sex,
          goals,
          conditions,
          allergens,
          dietType,
          dislikes,
          cookingTime,
          householdSize,
          budgetWeekly: budget ? Number(budget) : null,
          mealsEnabled,
          skillLevel,
          mealPrep,
          lunchboxNeeded,
          activityLevel,
          habits: {
            breakfast: habitBreakfast,
            water: habitWater,
            sugary: habitSugary,
            eat_out: habitEatOut,
          },
          weightKg: needsBody ? weightNum : null,
          heightCm: needsBody ? heightNum : null,
        }, editing);
      } catch (err) {
        // The server action ends in redirect(), which throws NEXT_REDIRECT —
        // that's successful navigation, not an error.
        const digest =
          err && typeof err === "object" && "digest" in err
            ? String((err as { digest: unknown }).digest)
            : "";
        if (digest.startsWith("NEXT_REDIRECT")) return;
        toast.error(t("saveError"));
      }
    });
  }

  const sectionCls = "flex flex-col gap-4 animate-in fade-in slide-in-from-bottom-2";
  const groupLabel = "px-1 text-xs font-medium uppercase tracking-wide text-muted-foreground";

  return (
    <div className="flex flex-col gap-6">
      {/* Progress */}
      <div>
        <p className="mb-1.5 text-xs font-medium text-muted-foreground">
          {t("stepOf", { current: step + 1, total: TOTAL_STEPS })}
        </p>
        <div className="h-1.5 overflow-hidden rounded-full bg-muted">
          <div
            className="h-full rounded-full bg-primary transition-all duration-300"
            style={{ width: `${((step + 1) / TOTAL_STEPS) * 100}%` }}
          />
        </div>
      </div>

      {/* Step 1 — who you are */}
      {step === 0 ? (
        <section className={sectionCls}>
          <h2 className="font-serif text-xl font-semibold">{t("s1Title")}</h2>
          <div className="flex gap-2">
            {(
              [
                { key: "adult", Icon: User },
                { key: "child", Icon: Baby },
              ] as const
            ).map(({ key, Icon }) => (
              <button
                key={key}
                type="button"
                onClick={() => setProfileType(key)}
                aria-pressed={profileType === key}
                className={cn(
                  "flex flex-1 flex-col items-center gap-1.5 rounded-2xl border p-4 text-sm font-medium transition-all active:scale-[0.98]",
                  profileType === key
                    ? "border-primary bg-primary/10 text-primary-dark"
                    : "border-border bg-card",
                )}
              >
                <Icon className="size-6" aria-hidden />
                {t(key === "adult" ? "forMe" : "forChild")}
              </button>
            ))}
          </div>
          {profileType === "child" ? (
            <div className="rounded-2xl border border-coach/40 bg-coach/10 p-4 text-sm">
              <p className="font-medium">👶 {t("childTitle")}</p>
              <p className="mt-1 text-muted-foreground">{t("childBody")}</p>
            </div>
          ) : (
            <>
              <div className="space-y-1.5">
                <Label htmlFor="ob-name">{t("nameLabel")}</Label>
                <Input
                  id="ob-name"
                  value={firstName}
                  onChange={(e) => setFirstName(e.target.value)}
                  placeholder={t("namePlaceholder")}
                  className="h-11"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="ob-age">{t("ageLabel")}</Label>
                <Input
                  id="ob-age"
                  type="number"
                  inputMode="numeric"
                  min={16}
                  max={100}
                  value={age}
                  onChange={(e) => setAge(e.target.value)}
                  placeholder="30"
                  className="h-11 w-28"
                />
              </div>
              <div className="space-y-1.5">
                <p className={groupLabel}>{t("sexLabel")}</p>
                <div className="flex flex-wrap gap-2">
                  {(["female", "male", "other"] as const).map((s) => (
                    <Chip key={s} selected={sex === s} onClick={() => setSex(s)}>
                      {t(`sex_${s}`)}
                    </Chip>
                  ))}
                </div>
              </div>
            </>
          )}
        </section>
      ) : null}

      {/* Step 2 — goals */}
      {step === 1 ? (
        <section className={sectionCls}>
          <h2 className="font-serif text-xl font-semibold">{t("s2Title")}</h2>
          <p className="text-sm text-muted-foreground">{t("s2Hint")}</p>
          <div className="flex flex-wrap gap-2">
            {GOALS.map(({ key, emoji }) => (
              <Chip
                key={key}
                selected={goals.includes(key)}
                onClick={() => setGoals((g) => toggle(g, key))}
              >
                {emoji} {tGoals(key)}
              </Chip>
            ))}
          </div>
          {goals.length > 1 ? (
            <p className="text-xs text-muted-foreground">
              {t("primaryGoal", { goal: tGoals(goals[0]) })}
            </p>
          ) : null}
        </section>
      ) : null}

      {/* Step 3 — health (clinical gate) */}
      {step === 2 ? (
        <section className={sectionCls}>
          <h2 className="font-serif text-xl font-semibold">{t("s3Title")}</h2>
          <p className="text-sm text-muted-foreground">{t("s3Hint")}</p>
          <div className="flex flex-wrap gap-2">
            <Chip
              selected={conditions.length === 0}
              onClick={() => setConditions([])}
            >
              ✅ {t("condNone")}
            </Chip>
            {CONDITIONS.map((c) => (
              <Chip
                key={c}
                selected={conditions.includes(c)}
                onClick={() => setConditions((cs) => toggle(cs, c))}
              >
                {t(`cond_${c}`)}
              </Chip>
            ))}
          </div>
          {conditions.length > 0 ? (
            <div className="rounded-2xl border border-danger/30 bg-danger/5 p-4 text-sm">
              <p className="font-medium text-danger">{t("clinicalNoteTitle")}</p>
              <p className="mt-1 text-muted-foreground">{t("clinicalNoteBody")}</p>
            </div>
          ) : null}
        </section>
      ) : null}

      {/* Step 4 — allergens + diet */}
      {step === 3 ? (
        <section className={sectionCls}>
          <h2 className="font-serif text-xl font-semibold">{t("s4Title")}</h2>
          <div className="space-y-1.5">
            <p className={groupLabel}>{t("allergensLabel")}</p>
            <div className="flex flex-wrap gap-2">
              {ALLERGEN_KEYS.map((a) => (
                <Chip
                  key={a}
                  danger
                  selected={allergens.includes(a)}
                  onClick={() => setAllergens((as) => toggle(as, a))}
                >
                  {ALLERGEN_EMOJI[a]} {tAllergens(a)}
                </Chip>
              ))}
            </div>
          </div>
          <div className="space-y-1.5">
            <p className={groupLabel}>{t("dietLabel")}</p>
            <div className="flex flex-wrap gap-2">
              {(["omnivore", "vegetarian", "vegan", "pescatarian"] as const).map(
                (d) => (
                  <Chip key={d} selected={dietType === d} onClick={() => setDietType(d)}>
                    {tDiets(d)}
                  </Chip>
                ),
              )}
            </div>
          </div>
        </section>
      ) : null}

      {/* Step 5 — dislikes (search over the catalog, spec §7) */}
      {step === 4 ? (
        <section className={sectionCls}>
          <h2 className="font-serif text-xl font-semibold">{t("s5Title")}</h2>
          <p className="text-sm text-muted-foreground">{t("s5Hint")}</p>

          <Input
            value={dislikeQuery}
            onChange={(e) => setDislikeQuery(e.target.value)}
            placeholder={t("s5SearchPlaceholder")}
            className="h-11"
            aria-label={t("s5SearchPlaceholder")}
          />

          {dislikes.length > 0 ? (
            <div className="space-y-1.5">
              <p className={groupLabel}>
                {t("s5Selected", { count: dislikes.length })}
              </p>
              <div className="flex flex-wrap gap-2">
                {dislikes.map((slug) => (
                  <Chip
                    key={slug}
                    danger
                    selected
                    onClick={() => setDislikes((d) => toggle(d, slug))}
                  >
                    {catalog.find((c) => c.slug === slug)?.name ?? slug} ✕
                  </Chip>
                ))}
              </div>
            </div>
          ) : null}

          {(() => {
            const q = normalize(dislikeQuery.trim());
            const matches = (
              q.length > 0
                ? catalog.filter(
                    (c) =>
                      normalize(c.name).includes(q) || c.slug.includes(q),
                  )
                : catalog
            )
              .filter((c) => !dislikes.includes(c.slug))
              .slice(0, 24);
            if (q.length > 0 && matches.length === 0) {
              return (
                <p className="text-sm text-muted-foreground">
                  {t("s5NoResults")}
                </p>
              );
            }
            return (
              <div className="flex flex-wrap gap-2">
                {matches.map(({ slug, name }) => (
                  <Chip
                    key={slug}
                    selected={false}
                    onClick={() => setDislikes((d) => toggle(d, slug))}
                  >
                    {name}
                  </Chip>
                ))}
              </div>
            );
          })()}
        </section>
      ) : null}

      {/* Step 6 — real kitchen */}
      {step === 5 ? (
        <section className={sectionCls}>
          <h2 className="font-serif text-xl font-semibold">{t("s6Title")}</h2>
          <div className="space-y-1.5">
            <p className={groupLabel}>{t("timeLabel")}</p>
            <div className="flex flex-wrap gap-2">
              {(["quick", "medium", "elaborate"] as const).map((ct) => (
                <Chip key={ct} selected={cookingTime === ct} onClick={() => setCookingTime(ct)}>
                  {t(`time_${ct}`)}
                </Chip>
              ))}
            </div>
          </div>
          <div className="space-y-1.5">
            <p className={groupLabel}>{t("householdLabel")}</p>
            <div className="flex items-center gap-3">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setHouseholdSize((n) => Math.max(1, n - 1))}
                aria-label="−"
              >
                −
              </Button>
              <span className="w-8 text-center text-lg font-semibold tabular-nums">
                {householdSize}
              </span>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setHouseholdSize((n) => Math.min(10, n + 1))}
                aria-label="+"
              >
                +
              </Button>
            </div>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="ob-budget">{t("budgetLabel")}</Label>
            <Input
              id="ob-budget"
              type="number"
              inputMode="numeric"
              min={0}
              value={budget}
              onChange={(e) => setBudget(e.target.value)}
              placeholder={t("budgetPlaceholder")}
              className="h-11 w-44"
            />
          </div>
          <div className="space-y-1.5">
            <p className={groupLabel}>{t("mealsLabel")}</p>
            <div className="flex flex-wrap gap-2">
              {(["breakfast", "lunch", "dinner", "snack"] as const).map((m) => (
                <Chip
                  key={m}
                  selected={mealsEnabled.includes(m)}
                  onClick={() => setMealsEnabled((ms) => toggle(ms, m))}
                >
                  {tSlots(m)}
                </Chip>
              ))}
            </div>
          </div>
          <div className="space-y-1.5">
            <p className={groupLabel}>{t("skillLabel")}</p>
            <div className="flex flex-wrap gap-2">
              {(["beginner", "intermediate", "advanced"] as const).map((s) => (
                <Chip key={s} selected={skillLevel === s} onClick={() => setSkillLevel(s)}>
                  {t(`skill_${s}`)}
                </Chip>
              ))}
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <Chip selected={mealPrep} onClick={() => setMealPrep((v) => !v)}>
              🍱 {t("mealPrep")}
            </Chip>
            <Chip selected={lunchboxNeeded} onClick={() => setLunchboxNeeded((v) => !v)}>
              🎒 {t("lunchbox")}
            </Chip>
          </div>
        </section>
      ) : null}

      {/* Step 7 — activity + habits */}
      {step === 6 ? (
        <section className={sectionCls}>
          <h2 className="font-serif text-xl font-semibold">{t("s7Title")}</h2>
          <div className="space-y-1.5">
            <p className={groupLabel}>{t("activityLabel")}</p>
            <div className="flex flex-wrap gap-2">
              {(["sedentary", "light", "moderate", "high"] as const).map((a) => (
                <Chip key={a} selected={activityLevel === a} onClick={() => setActivityLevel(a)}>
                  {t(`activity_${a}`)}
                </Chip>
              ))}
            </div>
          </div>
          <div className="space-y-1.5">
            <p className={groupLabel}>{t("habitBreakfast")}</p>
            <div className="flex gap-2">
              <Chip selected={habitBreakfast} onClick={() => setHabitBreakfast(true)}>
                {t("yes")}
              </Chip>
              <Chip selected={!habitBreakfast} onClick={() => setHabitBreakfast(false)}>
                {t("no")}
              </Chip>
            </div>
          </div>
          <div className="space-y-1.5">
            <p className={groupLabel}>{t("habitWater")}</p>
            <div className="flex flex-wrap gap-2">
              {(["low", "ok", "high"] as const).map((w) => (
                <Chip key={w} selected={habitWater === w} onClick={() => setHabitWater(w)}>
                  {t(`water_${w}`)}
                </Chip>
              ))}
            </div>
          </div>
          <div className="space-y-1.5">
            <p className={groupLabel}>{t("habitSugary")}</p>
            <div className="flex flex-wrap gap-2">
              {(["no", "sometimes", "daily"] as const).map((s) => (
                <Chip key={s} selected={habitSugary === s} onClick={() => setHabitSugary(s)}>
                  {t(`sugary_${s}`)}
                </Chip>
              ))}
            </div>
          </div>
          <div className="space-y-1.5">
            <p className={groupLabel}>{t("habitEatOut")}</p>
            <div className="flex flex-wrap gap-2">
              {(["rarely", "weekly", "often"] as const).map((e) => (
                <Chip key={e} selected={habitEatOut === e} onClick={() => setHabitEatOut(e)}>
                  {t(`eatout_${e}`)}
                </Chip>
              ))}
            </div>
          </div>
        </section>
      ) : null}

      {/* Step 8 — your target, explained */}
      {step === 7 ? (
        <section className={sectionCls}>
          <h2 className="font-serif text-xl font-semibold">{t("s8Title")}</h2>
          {needsBody ? (
            <>
              <div className="flex gap-3">
                <div className="flex-1 space-y-1.5">
                  <Label htmlFor="ob-weight">{t("weightLabel")}</Label>
                  <Input
                    id="ob-weight"
                    type="number"
                    inputMode="decimal"
                    min={30}
                    max={300}
                    value={weight}
                    onChange={(e) => setWeight(e.target.value)}
                    placeholder="70"
                    className="h-11"
                  />
                </div>
                <div className="flex-1 space-y-1.5">
                  <Label htmlFor="ob-height">{t("heightLabel")}</Label>
                  <Input
                    id="ob-height"
                    type="number"
                    inputMode="numeric"
                    min={120}
                    max={230}
                    value={height}
                    onChange={(e) => setHeight(e.target.value)}
                    placeholder="170"
                    className="h-11"
                  />
                </div>
              </div>
              {preview ? (
                <div className="rounded-2xl border border-primary/25 bg-primary/5 p-4">
                  <p className="text-sm font-medium">{t("targetTitle")}</p>
                  <p className="font-serif text-3xl font-semibold text-primary-dark">
                    {preview.kcal} kcal
                  </p>
                  <p className="mt-1 text-sm text-muted-foreground">
                    🥩 {preview.macros.protein_g} g · 🍞 {preview.macros.carbs_g} g ·
                    🥑 {preview.macros.fat_g} g · 💧 {(preview.water / 1000).toFixed(1)} L
                  </p>
                  <p className="mt-2 text-xs text-muted-foreground">
                    {t("targetExplain")}
                  </p>
                </div>
              ) : null}
            </>
          ) : (
            <div className="rounded-2xl border border-border bg-card p-4 text-sm text-muted-foreground">
              {t("summaryNoCalc")}
            </div>
          )}
          <p className="text-xs text-muted-foreground">{t("disclaimerStep")}</p>
        </section>
      ) : null}

      {/* Navigation */}
      <div className="mt-2 flex gap-3">
        {step > 0 ? (
          <Button
            type="button"
            variant="outline"
            className="h-11 gap-1.5"
            onClick={() => setStep((s) => s - 1)}
            disabled={pending}
          >
            <ArrowLeft className="size-4" aria-hidden />
            {t("back")}
          </Button>
        ) : null}
        {step < TOTAL_STEPS - 1 ? (
          <Button
            type="button"
            className="h-11 flex-1 gap-1.5 bg-primary text-primary-foreground transition-transform hover:bg-primary-dark active:scale-[0.98]"
            onClick={() => setStep((s) => s + 1)}
            disabled={!stepValid}
          >
            {t("next")}
            <ArrowRight className="size-4" aria-hidden />
          </Button>
        ) : (
          <Button
            type="button"
            className="h-11 flex-1 gap-2 bg-primary text-primary-foreground transition-transform hover:bg-primary-dark active:scale-[0.98]"
            onClick={submit}
            disabled={!stepValid || pending}
          >
            {pending ? <Loader2 className="size-4 animate-spin" aria-hidden /> : null}
            {t(editing ? "saveChanges" : "finish")}
          </Button>
        )}
      </div>
    </div>
  );
}
