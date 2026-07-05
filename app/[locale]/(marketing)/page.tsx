import { getTranslations, setRequestLocale } from "next-intl/server";
import { Check } from "lucide-react";
import { Link, redirect } from "@/i18n/navigation";
import { SignInForm } from "@/components/auth/sign-in-form";
import { LanguageToggle } from "@/components/auth/language-toggle";
import { BrandMark } from "@/components/brand-mark";
import { getCurrentUser } from "@/lib/supabase/server";
import type { LocaleParams } from "@/i18n/types";

export default async function WelcomePage({ params }: LocaleParams) {
  const { locale } = await params;
  setRequestLocale(locale);

  // Skip the welcome screen for users who already have a session.
  const user = await getCurrentUser();
  if (user) {
    redirect({ href: "/plan", locale });
  }

  const t = await getTranslations();
  const benefits = [
    t("welcome.benefit1"),
    t("welcome.benefit2"),
    t("welcome.benefit3"),
  ];

  return (
    <main className="relative flex min-h-dvh flex-col overflow-hidden">
      <div
        aria-hidden
        className="pointer-events-none absolute inset-x-0 top-0 h-80 bg-gradient-to-b from-primary/10 to-transparent"
      />

      <div className="relative mx-auto flex w-full max-w-md flex-1 flex-col px-6 py-7">
        <header className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <BrandMark className="size-9" />
            <span className="text-lg font-semibold tracking-tight">
              {t("app.name")}
            </span>
          </div>
          <LanguageToggle />
        </header>

        <div className="flex flex-1 flex-col justify-center gap-7 py-8">
          <div className="space-y-3 text-center">
            <h1 className="text-[27px] font-semibold leading-tight tracking-tight text-balance">
              {t("app.tagline")}
            </h1>
            <p className="text-muted-foreground text-balance">
              {t("auth.promise")}
            </p>
          </div>

          <ul className="mx-auto flex w-full max-w-xs flex-col gap-2.5">
            {benefits.map((benefit) => (
              <li key={benefit} className="flex items-center gap-3 text-sm">
                <span className="flex size-5 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary">
                  <Check className="size-3" aria-hidden />
                </span>
                <span className="text-foreground">{benefit}</span>
              </li>
            ))}
          </ul>

          <div className="rounded-2xl border border-border bg-card p-5 shadow-sm">
            <SignInForm locale={locale} />
          </div>

          <p className="text-center text-xs text-muted-foreground text-balance">
            {t("auth.legalBefore")}
            <Link
              href="/legal"
              className="font-medium text-foreground underline underline-offset-2"
            >
              {t("auth.termsLink")}
            </Link>
            {t("auth.legalAnd")}
            <Link
              href="/legal"
              className="font-medium text-foreground underline underline-offset-2"
            >
              {t("auth.privacyLink")}
            </Link>
            .
          </p>
        </div>
      </div>
    </main>
  );
}
