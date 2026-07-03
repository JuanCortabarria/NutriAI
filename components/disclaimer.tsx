import { useTranslations } from "next-intl";

/** Required disclaimer — visible on Plan, Recipe and the onboarding final step. */
export function Disclaimer() {
  const t = useTranslations();
  return (
    <p className="text-center text-xs text-balance text-muted-foreground">
      {t("disclaimer")}
    </p>
  );
}
