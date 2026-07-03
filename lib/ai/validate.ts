// Phase 4 — schema + allergen + rules validation (spec §5.1 step 4).
// SAFETY-CRITICAL: allergen enforcement lives here (two-barrier design).
// Never weaken, bypass, or temporarily disable this module; any change
// requires new fixture tests including allergen-violation fixtures.
export {};
