import { useTranslations } from "next-intl";
import { Stethoscope } from "lucide-react";
import { Disclaimer } from "@/components/disclaimer";

/**
 * Shown instead of plan generation when clinical_flag=true (rule #6):
 * warm, useful, and explicit that a professional should guide the diet.
 */
export function ClinicalReferral() {
  const t = useTranslations("referral");
  const items = [t("bring1"), t("bring2"), t("bring3")] as const;

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-col items-center gap-4 rounded-2xl border border-coach/30 bg-coach/5 px-6 py-10 text-center">
        <div className="flex size-14 items-center justify-center rounded-2xl bg-coach/15 text-coach">
          <Stethoscope className="size-7" aria-hidden />
        </div>
        <div className="space-y-1.5">
          <h2 className="font-serif text-lg font-semibold text-foreground">
            {t("title")}
          </h2>
          <p className="mx-auto max-w-sm text-sm text-muted-foreground">
            {t("body")}
          </p>
        </div>
      </div>

      <section className="space-y-2">
        <h3 className="px-1 text-xs font-medium uppercase tracking-wide text-muted-foreground">
          {t("bringTitle")}
        </h3>
        <ul className="divide-y divide-border overflow-hidden rounded-2xl border border-border bg-card">
          {items.map((item) => (
            <li key={item} className="flex gap-2.5 px-4 py-3 text-sm">
              <span aria-hidden>📋</span>
              {item}
            </li>
          ))}
        </ul>
      </section>

      <Disclaimer />
    </div>
  );
}
