import { cache } from "react";
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import type { User } from "@supabase/supabase-js";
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
 * The current authenticated user (or null). Memoized per request with React
 * `cache`, so the app shell layout and its page share a single `getUser()`
 * network call. Returns null when Supabase is unconfigured.
 */
export const getCurrentUser = cache(async (): Promise<User | null> => {
  if (!isSupabaseConfigured) return null;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  return user;
});

export type Profile = {
  id: string;
  language: string;
  first_name: string | null;
  household_size: number;
  goals: string[];
  meals_enabled: string[];
  budget_weekly: number | null;
  cooking_time: string;
  diet_type: string;
  allergens: string[];
  dislikes: string[];
  sex: string | null;
  birth_year: number | null;
  weight_kg: number | null;
  height_cm: number | null;
  activity_level: string | null;
  calorie_target: number | null;
  preference_summary: string | null;
  conditions: string[];
  clinical_flag: boolean;
  skill_level: string | null;
  meal_prep: boolean;
  lunchbox_needed: boolean;
  habits: Record<string, unknown> | null;
};

/**
 * The current user's profile row (or null before onboarding). Memoized per
 * request so the shell layout and pages share one query.
 */
export const getProfile = cache(async (): Promise<Profile | null> => {
  const user = await getCurrentUser();
  if (!user) return null;
  const supabase = await createClient();
  const { data } = await supabase
    .from("profiles")
    .select(
      "id, language, first_name, household_size, goals, meals_enabled, budget_weekly, cooking_time, diet_type, allergens, dislikes, sex, birth_year, weight_kg, height_cm, activity_level, calorie_target, preference_summary, conditions, clinical_flag, skill_level, meal_prep, lunchbox_needed, habits",
    )
    .eq("id", user.id)
    .maybeSingle();
  return (data as Profile) ?? null;
});

/**
 * Returns the authenticated user, or redirects to the localized welcome screen
 * when there is no session. Use in the app shell and any authenticated page.
 */
export async function requireUser(locale: string): Promise<User> {
  const user = await getCurrentUser();
  if (!user) {
    redirect({ href: "/", locale });
  }
  // `redirect` throws, so `user` is non-null past this point.
  return user!;
}
