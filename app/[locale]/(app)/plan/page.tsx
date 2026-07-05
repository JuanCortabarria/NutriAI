import { getTranslations, setRequestLocale } from "next-intl/server";
import { CalendarDays } from "lucide-react";
import { Screen } from "@/components/layout/screen";
import { PageHeader } from "@/components/layout/page-header";
import { EmptyState } from "@/components/empty-state";
import { Disclaimer } from "@/components/disclaimer";
import { Button } from "@/components/ui/button";
import type { LocaleParams } from "@/i18n/types";

// Auth is enforced by the (app) layout; this screen only reads translations.
export default async function PlanPage({ params }: LocaleParams) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("plan");

  return (
    <Screen>
      <PageHeader title={t("title")} description={t("weekLabel")} />

      <EmptyState
        icon={CalendarDays}
        title={t("emptyTitle")}
        description={t("emptyDescription")}
        action={
          <Button disabled className="mt-1">
            {t("generate")}
          </Button>
        }
      />

      <div className="mt-auto pt-4">
        <Disclaimer />
      </div>
    </Screen>
  );
}
