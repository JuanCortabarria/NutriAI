import { setRequestLocale } from "next-intl/server";
import { BottomNav } from "@/components/bottom-nav";
import { requireUser } from "@/lib/supabase/server";

// The authenticated shell depends on per-request auth cookies, so it must be
// rendered dynamically (never statically prerendered at build time).
export const dynamic = "force-dynamic";

export default async function AppLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);

  // Auth guard for the whole authenticated shell.
  await requireUser(locale);

  return (
    <div className="relative mx-auto flex min-h-dvh w-full max-w-md flex-col">
      <div className="flex-1 pb-24">{children}</div>
      <BottomNav />
    </div>
  );
}
