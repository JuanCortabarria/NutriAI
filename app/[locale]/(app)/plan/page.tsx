import { getTranslations, setRequestLocale } from "next-intl/server";
import { Disclaimer } from "@/components/disclaimer";
import { requireUser } from "@/lib/supabase/server";

export default async function PlanPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);

  const user = await requireUser(locale);
  const t = await getTranslations("plan");

  return (
    <main className="flex flex-col gap-5 px-6 py-6">
      <h1 className="text-2xl font-semibold tracking-tight">{t("title")}</h1>

      {user?.email ? (
        <div className="rounded-xl border border-border bg-card p-4">
          <p className="text-sm font-medium text-primary">
            {t("signedInAs", { email: user.email })}
          </p>
        </div>
      ) : null}

      <div className="rounded-xl border border-dashed border-border bg-surface p-4 text-sm text-muted-foreground">
        {t("scaffoldNote")}
      </div>

      <div className="mt-auto pt-6">
        <Disclaimer />
      </div>
    </main>
  );
}
