import { getTranslations, setRequestLocale } from "next-intl/server";
import { ShoppingBasket } from "lucide-react";
import { ScreenStub } from "@/components/screen-stub";
import type { LocaleParams } from "@/i18n/types";

export default async function GroceriesPage({ params }: LocaleParams) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("groceries");
  return <ScreenStub title={t("title")} icon={ShoppingBasket} />;
}
