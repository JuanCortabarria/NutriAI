import { getTranslations, setRequestLocale } from "next-intl/server";
import { ArrowLeft } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { Disclaimer } from "@/components/disclaimer";
import type { LocaleParams } from "@/i18n/types";

export default async function LegalPage({ params }: LocaleParams) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations();

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col gap-6 px-5 py-6">
      <Link
        href="/"
        className="inline-flex w-fit items-center gap-1.5 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground"
      >
        <ArrowLeft className="size-4" aria-hidden />
        {t("common.back")}
      </Link>

      <h1 className="text-2xl font-semibold tracking-tight">
        {t("legal.title")}
      </h1>

      <div className="rounded-2xl border border-dashed border-border bg-card p-5 text-sm text-muted-foreground">
        {t("common.comingSoonDescription")}
      </div>

      <div className="mt-auto pt-4">
        <Disclaimer />
      </div>
    </main>
  );
}
