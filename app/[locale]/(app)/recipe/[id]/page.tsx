import { getTranslations, setRequestLocale } from "next-intl/server";
import { UtensilsCrossed } from "lucide-react";
import { ScreenStub } from "@/components/screen-stub";

export default async function RecipePage({
  params,
}: {
  params: Promise<{ locale: string; id: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("recipe");
  return <ScreenStub title={t("title")} icon={UtensilsCrossed} />;
}
