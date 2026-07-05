import { getTranslations, setRequestLocale } from "next-intl/server";
import { Screen } from "@/components/layout/screen";
import { PageHeader } from "@/components/layout/page-header";
import { LanguageToggle } from "@/components/auth/language-toggle";
import { SignOutButton } from "@/components/auth/sign-out-button";
import { requireUser } from "@/lib/supabase/server";
import type { LocaleParams } from "@/i18n/types";

function SectionLabel({ children }: { children: React.ReactNode }) {
  return (
    <h2 className="px-1 text-xs font-medium uppercase tracking-wide text-muted-foreground">
      {children}
    </h2>
  );
}

export default async function ProfilePage({ params }: LocaleParams) {
  const { locale } = await params;
  setRequestLocale(locale);

  const user = await requireUser(locale);
  const t = await getTranslations();
  const email = user.email ?? "";
  const initial = email.charAt(0).toUpperCase() || "U";

  return (
    <Screen>
      <PageHeader title={t("profile.title")} />

      <section className="space-y-2">
        <SectionLabel>{t("profile.accountSection")}</SectionLabel>
        <div className="flex items-center gap-3 rounded-2xl border border-border bg-card p-4">
          <div
            className="flex size-11 shrink-0 items-center justify-center rounded-full bg-primary/10 text-base font-semibold text-primary"
            aria-hidden
          >
            {initial}
          </div>
          <div className="min-w-0">
            <p className="truncate text-sm font-medium">{email}</p>
            <p className="text-xs text-muted-foreground">{t("app.name")}</p>
          </div>
        </div>
      </section>

      <section className="space-y-2">
        <SectionLabel>{t("profile.preferencesSection")}</SectionLabel>
        <div className="rounded-2xl border border-border bg-card">
          <div className="flex items-center justify-between p-4">
            <span className="text-sm font-medium">
              {t("profile.languageLabel")}
            </span>
            <LanguageToggle />
          </div>
        </div>
      </section>

      <div className="mt-auto pt-4">
        <SignOutButton locale={locale} />
      </div>
    </Screen>
  );
}
