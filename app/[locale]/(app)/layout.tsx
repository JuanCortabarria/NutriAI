import { setRequestLocale } from "next-intl/server";
import { redirect } from "@/i18n/navigation";
import { BottomNav } from "@/components/bottom-nav";
import { getProfile, requireUser } from "@/lib/supabase/server";
import type { LocaleParams } from "@/i18n/types";

// The authenticated shell depends on per-request auth cookies, so it must be
// rendered dynamically (never statically prerendered at build time).
export const dynamic = "force-dynamic";

export default async function AppLayout({
  children,
  params,
}: { children: React.ReactNode } & LocaleParams) {
  const { locale } = await params;
  setRequestLocale(locale);

  // Auth guard for the whole authenticated shell.
  await requireUser(locale);
  // New users complete the interview before entering the app.
  const profile = await getProfile();
  if (!profile) {
    redirect({ href: "/onboarding", locale });
  }

  return (
    <div className="relative mx-auto flex min-h-dvh w-full max-w-md flex-col">
      <div className="flex flex-1 flex-col pb-24">{children}</div>
      <BottomNav />
    </div>
  );
}
