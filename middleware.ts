import createMiddleware from "next-intl/middleware";
import type { NextRequest } from "next/server";
import { routing } from "./i18n/routing";
import { updateSession } from "./lib/supabase/middleware";

const handleI18nRouting = createMiddleware(routing);

export async function middleware(request: NextRequest) {
  // 1. Locale routing (redirects `/` -> `/es`, rewrites locale-prefixed paths).
  const response = handleI18nRouting(request);
  // 2. Refresh the Supabase session, writing cookies onto the i18n response.
  return updateSession(request, response);
}

export const config = {
  // Run on all app routes except Next internals, files with an extension, the
  // auth callback and API routes (which manage their own cookies/responses).
  matcher: ["/((?!api|auth|_next|_vercel|.*\\..*).*)"],
};
