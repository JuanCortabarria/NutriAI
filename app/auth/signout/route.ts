import { NextResponse } from "next/server";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/server";
import { routing } from "@/i18n/routing";

/** Signs the user out and returns them to the localized welcome screen. */
export async function POST(request: Request) {
  const { origin } = new URL(request.url);
  const formData = await request.formData().catch(() => null);
  const requested = formData?.get("locale");
  const locale =
    typeof requested === "string" &&
    routing.locales.includes(requested as (typeof routing.locales)[number])
      ? requested
      : routing.defaultLocale;

  if (isSupabaseConfigured) {
    const supabase = await createClient();
    await supabase.auth.signOut();
  }

  return NextResponse.redirect(`${origin}/${locale}`, { status: 303 });
}
