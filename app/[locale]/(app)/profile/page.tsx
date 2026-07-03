import { getTranslations, setRequestLocale } from "next-intl/server";
import { LanguageToggle } from "@/components/auth/language-toggle";
import { SignOutButton } from "@/components/auth/sign-out-button";
import { requireUser } from "@/lib/supabase/server";

export default async function ProfilePage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);

  const user = await requireUser(locale);
  const t = await getTranslations();

  return (
    <main className="flex flex-col gap-5 px-6 py-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold tracking-tight">
          {t("profile.title")}
        </h1>
        <LanguageToggle />
      </div>

      {user?.email ? (
        <div className="rounded-xl border border-border bg-card p-4">
          <p className="text-sm text-muted-foreground">{user.email}</p>
        </div>
      ) : null}

      <div className="rounded-xl border border-dashed border-border bg-surface p-4 text-sm text-muted-foreground">
        {t("common.comingSoon")}
      </div>

      <SignOutButton locale={locale} />
    </main>
  );
}
