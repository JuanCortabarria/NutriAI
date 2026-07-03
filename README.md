# Nutri AI

AI-powered weekly meal planner. See [`CLAUDE.md`](CLAUDE.md) for the working
agreement, [`nutri-ai-development-plan.md`](nutri-ai-development-plan.md) for the
product, and [`nutri-ai-technical-spec.md`](nutri-ai-technical-spec.md) for the
implementation (the source of truth).

## Stack

Next.js 15 (App Router, TypeScript, server actions) · Tailwind v4 + shadcn/ui ·
next-intl (`/es`, `/en`) · Supabase (Postgres + Auth: Google & magic link) ·
Anthropic `claude-haiku-4-5` (Phase 4) · PWA · Vercel.

## Getting started

1. Copy env and fill in the Supabase keys:

   ```bash
   cp .env.example .env.local
   ```

   Set `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY`. In the
   Supabase dashboard enable the **Google** and **Email (magic link)** auth
   providers and add `http://localhost:3000/auth/callback` to the redirect URLs.

2. Run the dev server:

   ```bash
   npm run dev
   ```

   Open http://localhost:3000 — it redirects to `/es`. Use the language toggle
   for `/en`. Sign in with Google or a magic link.

## Project layout

```
app/[locale]/            # es | en routes (next-intl)
  (marketing)/page.tsx   # welcome + sign-in
  (app)/                 # authenticated shell (bottom nav): plan, recipe,
                         #   groceries, checkin, profile
  onboarding/  legal/
app/auth/                # OAuth/magic-link callback + sign-out (no locale prefix)
components/              # UI + auth + brand + nav (shadcn in components/ui)
i18n/                    # next-intl routing, navigation, request config
lib/supabase/            # browser / server / middleware clients
lib/ai/  lib/grocery.ts  lib/nutrition.ts   # implemented in later phases
messages/                # es.json, en.json
supabase/                # migrations + seed (Phase 2)
```

## Build phases

Tracked in [`CLAUDE.md`](CLAUDE.md). This repo currently completes **Phase 1
(scaffold + auth)**.
