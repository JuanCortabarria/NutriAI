import { getTranslations, setRequestLocale } from "next-intl/server";
import { ClipboardList } from "lucide-react";
import { ScreenStub } from "@/components/screen-stub";
import type { LocaleParams } from "@/i18n/types";

export default async function CheckinPage({ params }: LocaleParams) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("checkin");
  return <ScreenStub title={t("title")} icon={ClipboardList} />;
}
