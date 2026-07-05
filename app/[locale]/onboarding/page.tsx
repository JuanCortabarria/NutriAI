import { getTranslations, setRequestLocale } from "next-intl/server";
import { Sparkles } from "lucide-react";
import { ScreenStub } from "@/components/screen-stub";
import type { LocaleParams } from "@/i18n/types";

export default async function OnboardingPage({ params }: LocaleParams) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("onboarding");
  return <ScreenStub title={t("title")} icon={Sparkles} />;
}
