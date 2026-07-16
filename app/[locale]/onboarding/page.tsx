import { getTranslations, setRequestLocale } from "next-intl/server";
import { redirect } from "@/i18n/navigation";
import { BrandMark } from "@/components/brand-mark";
import { OnboardingWizard } from "@/components/onboarding/wizard";
import {
  createClient,
  getProfile,
  requireUser,
} from "@/lib/supabase/server";
import type { LocaleParams } from "@/i18n/types";

// Depends on per-request auth cookies.
export const dynamic = "force-dynamic";

export default async function OnboardingPage({
  params,
  searchParams,
}: LocaleParams & { searchParams: Promise<{ edit?: string }> }) {
  const { locale } = await params;
  const { edit } = await searchParams;
  setRequestLocale(locale);

  await requireUser(locale);
  const profile = await getProfile();
  const editing = Boolean(edit && profile);
  // Already onboarded → straight to the app (unless explicitly editing).
  if (profile && !editing) {
    redirect({ href: "/plan", locale });
  }

  const supabase = await createClient();
  const { data: catalogData } = await supabase
    .from("ingredient_catalog")
    .select("slug, name_es, name_en")
    .eq("is_pantry_staple", false)
    .order("name_es");
  const catalog = (catalogData ?? []).map((c) => ({
    slug: c.slug as string,
    name: (locale === "es" ? c.name_es : c.name_en) as string,
  }));

  const t = await getTranslations("onboarding");

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col gap-6 px-5 py-7">
      <header className="flex items-center gap-2">
        <BrandMark className="size-8" />
        <span className="font-semibold">Nutri AI</span>
      </header>
      <div>
        <h1 className="font-serif text-2xl font-semibold tracking-tight">
          {editing ? t("editTitle") : t("title")}
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          {editing ? t("editSubtitle") : t("subtitle")}
        </p>
      </div>
      <OnboardingWizard
        locale={locale}
        catalog={catalog}
        initial={editing ? profile : null}
        editing={editing}
      />
    </main>
  );
}
