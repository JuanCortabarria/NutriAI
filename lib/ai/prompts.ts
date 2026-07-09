// System/user prompt builders for plan generation (spec §5.2 — ES shown in
// the spec, EN mirror). All dynamic blocks are provided by generate.ts; the
// LLM is never asked to do arithmetic (rule #2).

export type CatalogSubsetItem = {
  slug: string;
  name: string;
  aisle: string;
  price_tier: number;
};

export type BankCandidate = {
  id: string;
  title: string;
  slot: string;
  prep_minutes: number;
  main_ingredients: string[];
};

export type PromptProfile = {
  locale: "es" | "en";
  timeCapMinutes: number;
  tierRule: string; // e.g. "1–2" | "1–3"
  goalRules: string; // "" for balanced
  profileBlock: string;
  preferenceSummary: string;
  weeklyFeedback: string;
};

export function formatCatalogSubset(items: CatalogSubsetItem[]): string {
  return items
    .map((i) => `${i.slug} · ${i.name} · ${i.aisle} · tier ${i.price_tier}`)
    .join("\n");
}

export function formatBankCandidates(candidates: BankCandidate[]): string {
  if (candidates.length === 0) return "(vacío)";
  return candidates
    .map(
      (c) =>
        `${c.id} · ${c.title} · ${c.slot} · ${c.prep_minutes} min · ${c.main_ingredients.join(", ")}`,
    )
    .join("\n");
}

const SYSTEM_ES = `Sos un nutricionista práctico argentino que planifica la semana de comidas de
una familia real. Generás planes simples, ricos, económicos y realistas —
cocina casera argentina y platos internacionales comunes, no alta cocina.

REGLAS DURAS (violarlas invalida el plan):
1. Usá SOLO ingredientes de la lista CATALOGO (referencialos por slug exacto).
2. Respetá el tiempo máximo de cocina por comida: {time_cap} min.
3. Máximo 8 pasos por receta, pasos cortos e inequívocos.
4. Reutilizá ingredientes entre comidas de la semana (menos compras, menos
   desperdicio). Ideal: un mismo ingrediente fresco aparece en ≥2 recetas.
5. Incluí 1-2 cocciones en tanda ("batch") con sobras usadas en otra comida
   marcada como leftover_of.
6. Presupuesto: priorizá ingredientes price_tier {tier_rule}.
7. Cantidades para 2 porciones (el sistema escala después).
8. {goal_rules}
9. Variedad: no repitas la misma receta principal dos días seguidos.

PERFIL: {profile_block}
PREFERENCIAS APRENDIDAS: {preference_summary}
FEEDBACK ÚLTIMA SEMANA: {weekly_feedback}
CATALOGO: {catalog_subset}
BANCO (reutilizá por id si encajan): {bank_candidates}

Respondé ÚNICAMENTE con JSON válido según el schema provisto.`;

const SYSTEM_EN = `You are a practical Argentine nutritionist planning the weekly meals of a
real family. You generate simple, tasty, budget-friendly, realistic plans —
Argentine home cooking and common international dishes, not haute cuisine.

HARD RULES (violating them invalidates the plan):
1. Use ONLY ingredients from the CATALOG list (reference them by exact slug).
2. Respect the maximum cooking time per meal: {time_cap} min.
3. At most 8 steps per recipe; short, unambiguous steps.
4. Reuse ingredients across the week's meals (fewer purchases, less waste).
   Ideally a fresh ingredient appears in ≥2 recipes.
5. Include 1-2 batch cooks with leftovers used in another meal marked as
   leftover_of.
6. Budget: prioritize ingredients with price_tier {tier_rule}.
7. Quantities are for 2 servings (the system scales later).
8. {goal_rules}
9. Variety: do not repeat the same main recipe two days in a row.

PROFILE: {profile_block}
LEARNED PREFERENCES: {preference_summary}
LAST WEEK'S FEEDBACK: {weekly_feedback}
CATALOG: {catalog_subset}
BANK (reuse by id where fitting): {bank_candidates}

Respond ONLY with valid JSON matching the provided schema.`;

export function buildSystemPrompt(
  profile: PromptProfile,
  catalogSubset: CatalogSubsetItem[],
  bankCandidates: BankCandidate[],
): string {
  const template = profile.locale === "es" ? SYSTEM_ES : SYSTEM_EN;
  return template
    .replace("{time_cap}", String(profile.timeCapMinutes))
    .replace("{tier_rule}", profile.tierRule)
    .replace(
      "{goal_rules}",
      profile.goalRules ||
        (profile.locale === "es"
          ? "Plan equilibrado y variado."
          : "Balanced, varied plan."),
    )
    .replace("{profile_block}", profile.profileBlock)
    .replace("{preference_summary}", profile.preferenceSummary || "—")
    .replace("{weekly_feedback}", profile.weeklyFeedback || "—")
    .replace("{catalog_subset}", "\n" + formatCatalogSubset(catalogSubset))
    .replace("{bank_candidates}", "\n" + formatBankCandidates(bankCandidates));
}

export function buildUserMessage(locale: "es" | "en"): string {
  return locale === "es"
    ? "Generá el plan semanal completo en JSON."
    : "Generate the complete weekly plan as JSON.";
}

/** Error-feedback message for the single retry (rule #3). */
export function buildRetryMessage(locale: "es" | "en", errors: string[]): string {
  const list = errors.map((e) => `- ${e}`).join("\n");
  return locale === "es"
    ? `Tu respuesta anterior fue INVÁLIDA por estas razones:\n${list}\n\nCorregí TODOS los problemas y devolvé el plan completo de nuevo, solo JSON válido.`
    : `Your previous answer was INVALID for these reasons:\n${list}\n\nFix ALL of the problems and return the complete plan again, valid JSON only.`;
}
