"use client";

import { useTransition } from "react";
import { useTranslations } from "next-intl";
import { CheckCircle2, ThumbsDown, ThumbsUp } from "lucide-react";
import { cn } from "@/lib/utils";
import { rateMeal, toggleCooked } from "@/app/[locale]/(app)/recipe/actions";

/** 👍/👎 + "I cooked it" for a meal opened from this week's plan (spec §7.4). */
export function MealActions({
  locale,
  planMealId,
  rating,
  cooked,
}: {
  locale: string;
  planMealId: string;
  rating: 1 | -1 | null;
  cooked: boolean;
}) {
  const t = useTranslations("recipe");
  const [pending, startTransition] = useTransition();

  const rate = (value: 1 | -1) =>
    startTransition(() => rateMeal(locale, planMealId, value));
  const cook = () => startTransition(() => toggleCooked(locale, planMealId));

  const thumbCls = (active: boolean, tone: "up" | "down") =>
    cn(
      "flex size-11 items-center justify-center rounded-full border transition-all active:scale-95 disabled:opacity-60",
      active
        ? tone === "up"
          ? "border-primary bg-primary text-primary-foreground"
          : "border-danger bg-danger text-white"
        : "border-border bg-card text-muted-foreground hover:border-primary/40",
    );

  return (
    <div className="flex items-center gap-3 rounded-2xl border border-border bg-card p-3">
      <div className="flex gap-2">
        <button
          type="button"
          aria-label={t("rateUp")}
          aria-pressed={rating === 1}
          disabled={pending}
          onClick={() => rate(1)}
          className={thumbCls(rating === 1, "up")}
        >
          <ThumbsUp className="size-5" aria-hidden />
        </button>
        <button
          type="button"
          aria-label={t("rateDown")}
          aria-pressed={rating === -1}
          disabled={pending}
          onClick={() => rate(-1)}
          className={thumbCls(rating === -1, "down")}
        >
          <ThumbsDown className="size-5" aria-hidden />
        </button>
      </div>

      <button
        type="button"
        aria-pressed={cooked}
        disabled={pending}
        onClick={cook}
        className={cn(
          "ml-auto flex h-11 items-center gap-2 rounded-full border px-4 text-sm font-medium transition-all active:scale-95 disabled:opacity-60",
          cooked
            ? "border-primary bg-primary/10 text-primary-dark"
            : "border-border bg-card text-foreground hover:border-primary/40",
        )}
      >
        <CheckCircle2 className="size-4" aria-hidden />
        {cooked ? t("cookedDone") : t("cooked")}
      </button>
    </div>
  );
}
