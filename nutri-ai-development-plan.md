# Nutri AI — Development Plan (MVP)

**Version:** 1.1 · **Date:** July 2026 · **Owner:** Juan
**Context:** Solo experienced developer using Claude Code · Mobile-first PWA · Bilingual ES/EN, Argentina-first · Free during testing · Budget < $50/month · Flexible timeline
**Companion docs:** `nutri-ai-technical-spec.md` (implementation detail) · `CLAUDE.md` (Claude Code instructions) · Decision log in Appendix A

---

## 1. Product Summary

Nutri AI is an AI-powered personal nutrition assistant. The user answers a short questionnaire once (goals, restrictions, allergies, budget, cooking time, meals per day, household size) and Nutri AI plans their entire food week: a personalized meal plan, a simple recipe for every meal, and a consolidated grocery list grouped by supermarket aisle. Each week the user rates what they ate, and the next plan gets better.

The core promise: **the user never has to think about what to eat, what to cook, or what to buy.**

## 2. Target Users

Primary (MVP focus): busy adults 22–45 who cook at home but find weekly planning mentally exhausting — young professionals, students living alone, and couples/small families where one person handles food decisions. They want to eat better and waste less money, but "deciding" is the barrier, not cooking skill.

Secondary (post-MVP): people with specific goals (weight loss, muscle gain) tired of rigid diet apps, and people with dietary restrictions (vegetarian, gluten-free, allergies) for whom planning is extra work.

Not targeted in the MVP: clinical cases (diabetes, kidney disease, eating disorders, pregnancy). The app should detect these in onboarding and recommend professional guidance instead of generating a plan.

## 3. Main Problem the App Solves

Decision fatigue around food. The average person makes the "what do we eat?" decision 2–4 times a day, plus a weekly "what do we buy?" decision. The consequences of not deciding well: repetitive meals, expensive delivery, impulse supermarket purchases, wasted food, and abandoned health goals.

Existing tools solve fragments: recipe apps give ideas but no plan; calorie trackers log the past but don't plan the future; diet apps impose rigid templates that ignore budget, time, and taste. Nobody closes the full loop of **plan → cook → buy → learn**.

## 4. Value Proposition

"Your week of meals, solved in 2 minutes." Nutri AI is the only assistant that combines personalization (your goals, your taste, your budget, your time), a complete output (plan + recipes + shopping list, not just ideas), realism (simple recipes with common supermarket ingredients, not aspirational food-blog cooking), and a learning loop (each week's feedback shapes the next plan).

Differentiation vs. Mealime/Eat This Much: conversational-grade personalization from an LLM instead of filtered recipe databases, bilingual ES/EN from day one, and budget-awareness as a first-class constraint.

## 5. MVP Features

**In scope:**

1. **Onboarding questionnaire** — goals (balanced eating, save money, save time, weight loss/muscle gain), dietary preferences, restrictions, allergies, weekly food budget (ARS), cooking time available, meal slots (breakfast/lunch/dinner/snacks, each toggleable), household size. Body metrics (age, sex, weight, height) are asked **only** when a weight-related goal is selected, to compute a calorie target (Mifflin-St Jeor, moderate ±300 kcal adjustment, hard floor at 1,400 kcal). Multi-step, < 3 minutes, saved as an editable profile.
2. **Weekly meal plan generation** — 7 days × N meals, matched to the profile. Designed for realism: repeated ingredients across the week, batch-cooking suggestions, leftovers used intentionally.
3. **Daily recipes** — every meal has a recipe: ingredients with quantities (scaled to household size), steps, prep time, approximate calories and macros (shown as estimates).
4. **Automatic grocery list** — all ingredients across the week consolidated (quantities summed, pantry staples flagged), grouped by supermarket category (produce, meat/fish, dairy, dry goods, frozen, other), with checkboxes usable in-store.
5. **Meal replacement** — "swap this meal" regenerates a single slot respecting all constraints; grocery list updates automatically.
6. **Feedback loop** — thumbs up/down per meal + optional weekly check-in ("too much cooking?", "over budget?"). Feedback is stored as preferences and injected into the next generation.
7. **Bilingual ES/EN** — full UI and generated content in both languages, selected at onboarding.

**Explicitly out of scope for MVP:** native apps, calorie/photo tracking, supermarket price APIs or online ordering, social features, wearable integrations, payment/subscriptions, clinical diets.

## 6. Main App Screens

1. **Welcome** — language selection (ES/EN), value promise, sign-in (email magic link or Google).
2. **Onboarding wizard** — 7–8 steps, one question per screen, progress bar. Ends with "Generating your week…".
3. **Weekly plan (home)** — 7-day view, today expanded; each meal card shows name, photo placeholder, prep time. Actions: open recipe, swap meal, regenerate week.
4. **Recipe detail** — ingredients (scaled), steps, time, estimated macros, "I cooked this" + rating.
5. **Grocery list** — grouped by aisle, checkable, quantities consolidated, "already have it" toggle for staples.
6. **Meal swap sheet** — 3 alternative suggestions for the selected slot, or "surprise me".
7. **Weekly check-in** — end-of-week summary and 3 quick feedback questions feeding the next plan.
8. **Profile & settings** — edit any onboarding answer, language, delete account, disclaimer/terms.

## 7. User Journey

**First session:** discovers app via shared link → picks language → answers questionnaire (2–3 min) → watches plan generate (10–20 s with progress messaging) → lands on their week → opens Saturday's grocery list → shares reaction ("it did everything").

**Weekly rhythm:** Sunday: reviews next week's plan, swaps 1–2 meals, goes shopping with the checklist. Weekdays: opens app to see today's meals, cooks from the recipe, taps rating. End of week: 30-second check-in → next plan generates with adjustments ("less fish, cheaper cuts, faster dinners").

The retention hook is the Sunday ritual: plan + shop in one sitting. All notifications and design should reinforce that moment.

## 8. AI Features

**Where the LLM is used:**

- **Weekly plan generation (hybrid bank)** — one LLM call producing structured JSON (validated against a schema), not free text. The prompt includes the full profile, stored preferences, hard rules (simple realistic recipes, reuse ingredients across the week, respect budget tier and cooking time), **a pre-filtered subset of the ingredient catalog the model must pick from (by slug)**, and candidate recipes from the shared bank it can reuse by ID. New AI recipes enter the bank as `candidate`; consistently well-rated ones are promoted to `approved` and reused across users — variety early, quality control over time, and falling generation cost.
- **Single-meal swap** — a cheaper, smaller call regenerating one slot with the same constraints plus "different from: [rejected meal]".
- **Preference memory** — feedback (ratings + weekly check-in) is summarized into a compact preference profile ("dislikes fish, prefers <20 min dinners, found last week expensive") injected into every future generation.
- **Recipe Q&A (post-MVP)** — "can I substitute X?" chat on the recipe screen.

**Where AI is deliberately NOT used (deterministic code instead):**

- **Allergy and restriction enforcement** — double barrier, both in code: (1) *pre-filter*: ingredients violating the user's allergens/diet are removed from the catalog subset before it ever enters the prompt; (2) *post-validate*: every ingredient slug in the output is re-checked against the full catalog; any violation or unknown slug rejects the plan and triggers regeneration. Never trust the prompt alone for safety.
- **Grocery list math** — quantity consolidation, household scaling, and aisle grouping are computed from the structured plan + ingredient catalog. LLMs are unreliable at arithmetic; code is free and exact.
- **Macro estimates** — looked up from the catalog's nutrition data per ingredient, labeled as estimates.

**Cost control (fits < $50/month):** one weekly generation per user (~2–4K output tokens) with a small model (Claude Haiku class) costs well under $0.01. Even 500 active users ≈ a few dollars/month. Swaps are cheaper still. Cache generated recipes for reuse across users with similar profiles.

## 9. Basic Technical Architecture

```
[PWA client (Next.js)]
   │  HTTPS
[Next.js server actions / API routes]
   ├── Plan Service ──→ LLM API (structured JSON output)
   │        └── Validator: schema check + allergen filter + budget/time rules
   ├── Grocery Service (deterministic): consolidate → scale → group by aisle
   └── Feedback Service: ratings → preference summary
   │
[Postgres (Supabase)]
   tables: users, profiles, ingredient_catalog (name_es, name_en, aisle,
   allergens[], unit, nutrition), plans, meals, recipes, grocery_items, feedback
```

Key decisions: the LLM returns a machine-readable plan; everything downstream (grocery list, scaling, safety) is plain code operating on that structure. The `ingredient_catalog` is the backbone — start with ~300 common ingredients with ES/EN names, aisle, allergen tags, and basic nutrition (seed it with an LLM, review manually once). Bilingual output: generate in the user's language directly; UI strings via i18n files.

## 10. Suggested Tech Stack

| Layer | Choice | Why (solo + < $50/mo) |
|---|---|---|
| Frontend | Next.js 15 + TypeScript, PWA (installable, offline grocery list) | One codebase, huge AI-tool familiarity, free on Vercel |
| UI | Tailwind CSS + shadcn/ui | Fast, clean mobile UI without a designer |
| i18n | next-intl | Straightforward ES/EN routing and strings |
| Backend | Next.js server actions (no separate API) | Less surface area for one person |
| DB + Auth | Supabase free tier (Postgres, magic-link/Google auth) | Free up to MVP scale, SQL, row-level security |
| LLM | Claude Haiku class via API, with structured outputs + Zod validation | Cheap, fast, good enough for meal planning |
| Hosting | Vercel free tier | Zero-ops deploys |
| Analytics | PostHog free tier | Funnels + retention without cost |
| Errors | Sentry free tier | Solo devs need alerting |

Estimated running cost during testing: **$0–15/month** (LLM usage is the only real variable). Total headroom kept for growth within the $50 cap.

## 11. Development Roadmap

Flexible timeline → phases are gated by outcomes, not dates. Rough effort assumes part-time solo work with AI tools.

**Phase 0 — Foundation (~2 weeks):** repo, Next.js + Supabase + auth, i18n scaffold, data model, seed ingredient catalog (~300 items), deploy pipeline. *Done when: you can sign in and store a profile in both languages.*

**Phase 1 — Core loop (~3–4 weeks):** onboarding wizard → plan generation (LLM + validator + allergen filter) → weekly plan screen → recipe detail → grocery list service + screen. *Done when: a real profile produces a complete, safe, sensible week with a correct grocery list — test with your own household.*

**Phase 2 — Interactivity (~2 weeks):** meal swap, meal ratings, weekly check-in, preference memory, regenerate week. *Done when: week 2's plan visibly reflects week 1's feedback.*

**Phase 3 — Private beta (~3–4 weeks):** disclaimers/terms, empty/error states, PostHog events (activation: finished onboarding; core value: opened grocery list; retention: week-2 generation), recruit 15–25 testers (both languages), weekly interviews, iterate. *Done when: ≥40% of testers generate a second week.*

**Phase 4 — Post-MVP (backlog, prioritized by beta data):** native wrapper (Capacitor), list export/share, supermarket prices, freemium tier, nutritionist review of plan rules, clinical-adjacent modes with professional validation.

**Kill/pivot criteria:** if testers use the grocery list but ignore the plan (or vice versa), narrow the product to the part that retains.

## 12. Risks and Limitations

- **Safety/liability (top risk):** AI-generated nutrition advice without professional validation. Mitigations: code-level allergen enforcement (never prompt-only), onboarding screens out clinical cases, macros labeled as estimates, visible "not medical advice" disclaimer, conservative prompt rules (no extreme deficits, no supplements). Revisit professional review before any public/paid launch.
- **LLM output quality:** unrealistic recipes, wrong quantities, ingredient hallucinations. Mitigations: structured output + catalog validation, regeneration on failure, "report this recipe" button feeding a bad-output log you review weekly.
- **Retention risk:** novelty fades after 2–3 weeks if plans feel repetitive or ignore feedback. The preference memory (Phase 2) is the product, not a nice-to-have. Measure week-over-week regeneration as the north-star metric.
- **Bilingual scope tax:** every prompt, screen, and test exists twice. Mitigation: single structured-generation pipeline with language as a parameter; beta test both languages from day one so issues surface early.
- **Solo-dev scope creep:** the feature list above is already ambitious for one person. Mitigation: the out-of-scope list in §5 is a contract with yourself; anything new goes to the Phase 4 backlog.
- **Cost creep at scale:** free tiers end (~500+ MAU on Supabase/Vercel). Fine for MVP; monetization decision (freemium recommended for this market) becomes urgent only if retention is proven — which is the good problem.
- **Competition:** Mealime, Eat This Much, Samsung Food are established in English. Your wedge: LLM-grade personalization, ES/EN bilingual, and budget-first planning for the Spanish-speaking market they underserve.

---

## Appendix A — Decision Log (locked July 2026)

| Area | Decision |
|---|---|
| Platform | Mobile-first PWA (Next.js), native wrapper post-MVP |
| Market | Bilingual ES/EN from day one; Argentina-first localization (ARS, local ingredient names, aisle categories) |
| Meal slots | Breakfast, lunch, dinner, snacks — each user-toggleable |
| Goals | Balanced eating, save money, save time, weight loss/muscle gain (calorie targets, 1,400 kcal floor) |
| Recipe strategy | Hybrid bank: AI-generated → user-rated → promoted to shared approved bank |
| Auth | Google + email magic link via Supabase |
| Business model | Free during beta; monetization decided after retention is proven |
| Budget | < $50/month — Claude Haiku-class model, free-tier infra |
| Validation | AI-only + disclaimers; professional review before public launch; clinical cases screened out |
| Grocery scope | Smart in-app list (consolidated, aisle-grouped, checkable); export/share post-MVP |
| Design | "Fresh & clean": white base, green accent, Inter, shadcn/ui; name **Nutri AI**, logo later |
| Team & tooling | Solo experienced dev with Claude Code; GitHub + Vercel ready; Supabase project + Anthropic API key to create |

*Prepared as a working document — update it as beta learnings come in.*

