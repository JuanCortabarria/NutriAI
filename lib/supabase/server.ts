import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { redirect } from "@/i18n/navigation";

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

export const isSupabaseConfigured = Boolean(supabaseUrl && supabaseAnonKey);

/**
 * Server Supabase client for Server Components, Route Handlers and Server Actions.
 * Reads/writes the auth session via cookies.
 */
export async function createClient() {
  if (!isSupabaseConfigured) {
    throw new Error(
      "Supabase is not configured. Set NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY in .env.local.",
    );
  }

  const cookieStore = await cookies();

  return createServerClient(supabaseUrl!, supabaseAnonKey!, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        try {
          cookiesToSet.forEach(({ name, value, options }) =>
            cookieStore.set(name, value, options),
          );
        } catch {
          // Called from a Server Component — cookie writes are ignored here;
          // the middleware refreshes the session on the next request.
        }
      },
    },
  });
}

/**
 * Returns the authenticated user, or redirects to the localized welcome screen
 * when Supabase is unconfigured or there is no session. Use in the app shell
 * and any authenticated page so the Supabase client is only built when usable.
 */
export async function requireUser(locale: string) {
  if (!isSupabaseConfigured) {
    redirect({ href: "/", locale });
  }
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    redirect({ href: "/", locale });
  }
  return user;
}
