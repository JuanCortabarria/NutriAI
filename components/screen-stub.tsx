import type { LucideIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { Screen } from "@/components/layout/screen";
import { PageHeader } from "@/components/layout/page-header";
import { EmptyState } from "@/components/empty-state";

/** Phase 1 placeholder for screens that are built in later phases. */
export function ScreenStub({
  title,
  icon,
}: {
  title: string;
  icon: LucideIcon;
}) {
  const t = useTranslations("common");
  return (
    <Screen>
      <PageHeader title={title} />
      <EmptyState
        icon={icon}
        title={t("comingSoon")}
        description={t("comingSoonDescription")}
      />
    </Screen>
  );
}
