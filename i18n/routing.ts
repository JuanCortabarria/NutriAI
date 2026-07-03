import { defineRouting } from "next-intl/routing";

// Argentina default: Spanish. Both locales always carry a URL prefix (/es, /en).
export const routing = defineRouting({
  locales: ["es", "en"],
  defaultLocale: "es",
  localePrefix: "always",
});

export type Locale = (typeof routing.locales)[number];
