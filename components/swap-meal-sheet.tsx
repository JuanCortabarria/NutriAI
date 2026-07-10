"use client";

import { useState, useTransition } from "react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { ArrowLeftRight, Clock, Loader2 } from "lucide-react";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { recipeVisual } from "@/lib/recipe-visual";
import { swapMeal } from "@/app/[locale]/(app)/plan/actions";

export type SwapAlternative = {
  id: string;
  title: string;
  slot: string;
  prep_minutes: number;
  kcal_per_serving: number | null;
};

/** Bottom sheet with safe bank alternatives for one planned meal (spec §7.6). */
export function SwapMealSheet({
  locale,
  planMealId,
  slotLabel,
  alternatives,
}: {
  locale: string;
  planMealId: string;
  slotLabel: string;
  alternatives: SwapAlternative[];
}) {
  const t = useTranslations("swap");
  const [open, setOpen] = useState(false);
  const [pendingId, setPendingId] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function choose(recipeId: string) {
    setPendingId(recipeId);
    startTransition(async () => {
      await swapMeal(locale, planMealId, recipeId);
      setOpen(false);
      setPendingId(null);
      toast.success(t("success"));
    });
  }

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger
        aria-label={t("button")}
        className="flex size-9 shrink-0 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-primary/10 hover:text-primary active:scale-95"
      >
        <ArrowLeftRight className="size-4" aria-hidden />
      </SheetTrigger>
      <SheetContent side="bottom" className="rounded-t-2xl pb-8">
        <SheetHeader className="pb-1">
          <SheetTitle className="font-serif">
            {t("title", { slot: slotLabel })}
          </SheetTitle>
        </SheetHeader>

        {alternatives.length === 0 ? (
          <p className="px-4 pb-4 text-sm text-muted-foreground">{t("empty")}</p>
        ) : (
          <ul className="flex flex-col gap-2 px-4">
            {alternatives.map((alt) => {
              const { emoji, gradient } = recipeVisual(alt.slot, alt.title);
              const busy = isPending && pendingId === alt.id;
              return (
                <li key={alt.id}>
                  <button
                    type="button"
                    disabled={isPending}
                    onClick={() => choose(alt.id)}
                    className="flex w-full items-center gap-3 rounded-2xl border border-border bg-card p-3 text-left transition-all hover:border-primary/40 active:scale-[0.99] disabled:opacity-60"
                  >
                    <span
                      className="flex size-11 shrink-0 items-center justify-center rounded-xl text-xl"
                      style={{ backgroundImage: gradient }}
                      aria-hidden
                    >
                      {emoji}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-medium text-foreground">
                        {alt.title}
                      </span>
                      <span className="mt-0.5 flex items-center gap-2 text-xs text-muted-foreground">
                        <span className="flex items-center gap-1">
                          <Clock className="size-3.5" aria-hidden />
                          {alt.prep_minutes} min
                        </span>
                        {alt.kcal_per_serving ? (
                          <span className="tabular-nums">
                            {alt.kcal_per_serving} kcal
                          </span>
                        ) : null}
                      </span>
                    </span>
                    {busy ? (
                      <Loader2
                        className="size-4 shrink-0 animate-spin text-primary"
                        aria-hidden
                      />
                    ) : null}
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </SheetContent>
    </Sheet>
  );
}
