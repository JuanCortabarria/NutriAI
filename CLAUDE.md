# CLAUDE.md — Nutri AI

AI-powered weekly meal planner: onboarding questionnaire → LLM generates a 7-day meal plan → recipes + consolidated grocery list grouped by supermarket aisle → weekly feedback improves the next plan.

**Read first:** `nutri-ai-development-plan.md` (product) and `nutri-ai-technical-spec.md` (implementation — data model, prompts, schemas, algorithms). The spec is the source of truth; if code must deviate, update the spec in the same PR.

## Stack

Next.js 15 (App Router, TypeScript, server actions — no separate API), Tailwind + shadcn/ui, next-intl (`/es`, `/en`), Supabase (Postgres + Auth: Google & magic link, RLS everywhere), Anthropic API `claude-haiku-4-5` with structured outputs + Zod, Vercel hosting, PWA (grocery list must work offline).

## Commands

```bash
npm run dev          # local dev
npm run test         # vitest — lib/ must stay green
npm run e2e          # playwright smoke: onboard → generate → groceries
npx supabase db push # apply migrations
```

## Non-negotiable rules

1. **Allergen safety is enforced in code, never only in prompts.** Two barriers (spec §5.1): pre-filter the catalog subset sent to the LLM, and post-validate every output slug. Never weaken, bypass, or "temporarily disable" `lib/ai/validate.ts`. Any change to it requires new fixture tests including allergen-violation fixtures.
2. **The LLM never does arithmetic.** Quantity scaling, consolidation, rounding, macros, and calorie rollups are computed in `lib/grocery.ts` / `lib/nutrition.ts` from `ingredient_catalog` data. Pure functions, unit-tested.
3. **LLM output is structured JSON validated by Zod** (`lib/ai/schemas.ts`). One retry with error feedback on validation failure, then user-facing error. Log every rejected generation.
4. **Every user-owned table has RLS** (`user_id = auth.uid()`). `ingredient_catalog`/`recipes` are read-only to clients; writes via service role only.
5. **Both locales always.** Every screen and string ships in ES + EN in the same commit. Generated content is created in the user's language; Argentina defaults (ARS, metric, local aisles) apply to both.
6. **Users with `clinical_flag=true` never get a generated plan** — show the professional-guidance message.
7. Disclaimer ("Nutri AI genera sugerencias con IA y no reemplaza a un profesional de la salud") stays visible on Plan and Recipe screens.

## Conventions

- Server actions in `app/**/actions.ts`; shared logic in `lib/`; nothing AI-related outside `lib/ai/`.
- Recipes store quantities for `servings_base = 2`; scale only at render/grocery time.
- Ingredient references are catalog **slugs** end-to-end; never free-text ingredient strings in data.
- Migrations are append-only; seed data lives in `supabase/seed/`.
- Mobile-first: design at 390 px; test nothing wider first.
- Analytics event names as listed in spec §9 — don't invent variants.

## Build phases (check off as completed)

- [x] 1. Scaffold: Next+TS+Tailwind+shadcn+next-intl+Supabase auth _(local dev complete; add live keys to `.env.local` + deploy to Vercel to fully close)_
- [ ] 2. Migrations + RLS + ingredient catalog seed (~300 AR items) + manual allergen review _(migrations+RLS done; ~230-item seed authored — **manual allergen review still pending**, see `supabase/seed/README.md`)_
- [ ] 3. Onboarding wizard → profile (incl. calorie target + clinical screen)
- [x] 4. Generation pipeline (`lib/ai/*`) + validator fixture tests _(live LLM call pending a real `ANTHROPIC_API_KEY` in `.env.local`)_
- [ ] 5. Plan + Recipe screens
- [ ] 6. Grocery builder + tests → Groceries screen (offline-capable)
- [x] 7. Meal swap flow _(bank-first done; "sorprendeme" AI option pending `ANTHROPIC_API_KEY`)_
- [x] 8. Ratings, weekly check-in, preference memory, bank promotion cron _(preference-memory LLM merge pending `ANTHROPIC_API_KEY`)_
- [ ] 9. Legal, error/empty states, PostHog, Sentry, Playwright smoke
- [ ] 10. Private beta (15–25 testers) — monitor bad-output log, week-2 retention ≥40%

## Environment

```
NEXT_PUBLIC_SUPABASE_URL / NEXT_PUBLIC_SUPABASE_ANON_KEY
SUPABASE_SERVICE_ROLE_KEY   (server only — never expose)
ANTHROPIC_API_KEY           (server only)
NEXT_PUBLIC_POSTHOG_KEY / SENTRY_DSN   (Phase 9)
```

Budget guardrail: < $50/month total. One plan generation ≈ 3–4K output tokens on Haiku — log token usage per generation; alert if projected monthly spend exceeds $30.

<!-- code-graph-mcp:begin v2 -->
## Code Graph (repo-wide AST index)

AST + FTS + vector index of the whole repo — prefer over multi-round Grep/Read for
structural queries (LSP only sees open files; this sees everything). Fastest path = Bash CLI:

| Intent | Command |
|--------|---------|
| Who calls X / what X calls | `code-graph-mcp callgraph X` |
| Rename / refactor audit (refs) | `code-graph-mcp refs X` |
| Impact before editing a fn | `code-graph-mcp impact X` |
| Unfamiliar dir / module | `code-graph-mcp overview <dir>` |
| Symbol source / signature | `code-graph-mcp show X` |
| Concept search (no exact name) | `code-graph-mcp search "…"` (vector: MCP `semantic_code_search`) |
| grep + AST context | `code-graph-mcp grep "pat" [paths] [-t lang] [-g glob] [-c]` |

Still use Grep for literal strings/regex in non-code files; still Read files you'll edit.
Full command + MCP-tool table: `.claude/plugin_code_graph_mcp.md`
<!-- code-graph-mcp:end -->
