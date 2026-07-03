import { getTranslations, setRequestLocale } from "next-intl/server";
import { ScreenStub } from "@/components/screen-stub";

export default async function GroceriesPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("groceries");
  return <ScreenStub title={t("title")} />;
}
