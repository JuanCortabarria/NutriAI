import { getTranslations, setRequestLocale } from "next-intl/server";
import { Link, redirect } from "@/i18n/navigation";
import { SignInForm } from "@/components/auth/sign-in-form";
import { LanguageToggle } from "@/components/auth/language-toggle";
import { BrandMark } from "@/components/brand-mark";
import {
  createClient,
  isSupabaseConfigured,
} from "@/lib/supabase/server";

type PageParams = { params: Promise<{ locale: string }> };

export default async function WelcomePage({ params }: PageParams) {
  const { locale } = await params;
  setRequestLocale(locale);

  // Skip the welcome screen for users who already have a session.
  if (isSupabaseConfigured) {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (user) {
      redirect({ href: "/plan", locale });
    }
  }

  const t = await getTranslations();

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col px-6 py-8">
      <header className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <BrandMark className="size-8" />
          <span className="text-lg font-semibold">{t("app.name")}</span>
        </div>
        <LanguageToggle />
      </header>

      <div className="flex flex-1 flex-col justify-center gap-8 py-10">
        <div className="flex flex-col gap-3 text-center">
          <h1 className="text-2xl font-semibold tracking-tight text-balance">
            {t("app.tagline")}
          </h1>
          <p className="text-muted-foreground text-balance">
            {t("auth.promise")}
          </p>
        </div>

        <SignInForm locale={locale} />

        <p className="text-center text-xs text-muted-foreground">
          {t("auth.legalBefore")}
          <Link href="/legal" className="underline underline-offset-2">
            {t("auth.termsLink")}
          </Link>
          {t("auth.legalAnd")}
          <Link href="/legal" className="underline underline-offset-2">
            {t("auth.privacyLink")}
          </Link>
          .
        </p>
      </div>
    </main>
  );
}
