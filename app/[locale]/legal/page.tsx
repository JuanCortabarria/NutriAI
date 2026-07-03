import { getTranslations, setRequestLocale } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { Disclaimer } from "@/components/disclaimer";

export default async function LegalPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations();

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col gap-5 px-6 py-6">
      <Link
        href="/"
        className="text-sm font-medium text-muted-foreground hover:text-foreground"
      >
        ← {t("common.back")}
      </Link>
      <h1 className="text-2xl font-semibold tracking-tight">
        {t("legal.title")}
      </h1>
      <p className="text-sm text-muted-foreground">{t("common.comingSoon")}</p>
      <div className="mt-auto pt-6">
        <Disclaimer />
      </div>
    </main>
  );
}
