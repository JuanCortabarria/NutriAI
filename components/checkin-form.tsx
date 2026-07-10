"use client";

import { useState, useTransition } from "react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { submitCheckin } from "@/app/[locale]/(app)/checkin/actions";

type Initial = {
  effort: string | null;
  budget_fit: string | null;
  variety: string | null;
  notes: string | null;
};

const QUESTIONS = [
  { key: "effort", options: ["too_much", "ok", "want_more"] },
  { key: "budget_fit", options: ["over", "ok", "under"] },
  { key: "variety", options: ["repetitive", "ok", "too_varied"] },
] as const;

/** Weekly check-in form: 3 segmented questions + free text (spec §7.7). */
export function CheckinForm({
  locale,
  initial,
}: {
  locale: string;
  initial: Initial;
}) {
  const t = useTranslations("checkin");
  const [pending, startTransition] = useTransition();
  const [answers, setAnswers] = useState<Record<string, string | null>>({
    effort: initial.effort,
    budget_fit: initial.budget_fit,
    variety: initial.variety,
  });
  const [notes, setNotes] = useState(initial.notes ?? "");

  const complete = QUESTIONS.every((q) => answers[q.key]);

  function submit() {
    startTransition(async () => {
      const result = await submitCheckin(locale, { ...answers, notes });
      if (result?.ok) toast.success(t("saved"));
      else toast.error(t("error"));
    });
  }

  return (
    <div className="flex flex-col gap-5">
      {QUESTIONS.map(({ key, options }) => (
        <fieldset key={key} className="space-y-2">
          <legend className="text-sm font-medium text-foreground">
            {t(`q_${key}`)}
          </legend>
          <div className="flex gap-2">
            {options.map((opt) => (
              <button
                key={opt}
                type="button"
                aria-pressed={answers[key] === opt}
                onClick={() => setAnswers((a) => ({ ...a, [key]: opt }))}
                className={cn(
                  "flex-1 rounded-xl border px-2 py-2.5 text-sm font-medium transition-all active:scale-[0.98]",
                  answers[key] === opt
                    ? "border-primary bg-primary/10 text-primary-dark"
                    : "border-border bg-card text-muted-foreground hover:border-primary/40",
                )}
              >
                {t(`${key}_${opt}`)}
              </button>
            ))}
          </div>
        </fieldset>
      ))}

      <div className="space-y-2">
        <label htmlFor="checkin-notes" className="text-sm font-medium">
          {t("notesLabel")}
        </label>
        <textarea
          id="checkin-notes"
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          maxLength={500}
          rows={3}
          placeholder={t("notesPlaceholder")}
          className="w-full rounded-xl border border-border bg-card p-3 text-sm outline-none transition-colors placeholder:text-muted-foreground focus:border-primary"
        />
      </div>

      <Button
        type="button"
        onClick={submit}
        disabled={!complete || pending}
        className="h-11 gap-2 bg-primary text-primary-foreground transition-transform hover:bg-primary-dark active:scale-[0.98]"
      >
        {pending ? <Loader2 className="size-4 animate-spin" aria-hidden /> : null}
        {t("submit")}
      </Button>
      <p className="text-center text-xs text-muted-foreground">{t("hint")}</p>
    </div>
  );
}
