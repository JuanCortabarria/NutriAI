"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient, requireUser } from "@/lib/supabase/server";
import { mondayOf, toDateString } from "@/lib/week";

const CheckinSchema = z.object({
  effort: z.enum(["too_much", "ok", "want_more"]),
  budget_fit: z.enum(["over", "ok", "under"]),
  variety: z.enum(["repetitive", "ok", "too_varied"]),
  notes: z.string().trim().max(500).optional().default(""),
});

/**
 * Weekly check-in (spec §7.7): 3 questions + free text, stored per plan.
 * The preference-memory LLM merge (spec §5.1 updatePreferences) runs later —
 * it needs ANTHROPIC_API_KEY; feedback is persisted either way.
 */
export async function submitCheckin(locale: string, raw: unknown) {
  const user = await requireUser(locale);
  const parsed = CheckinSchema.safeParse(raw);
  if (!parsed.success) return { ok: false as const };
  const data = parsed.data;

  const supabase = await createClient();
  const { data: plan } = await supabase
    .from("plans")
    .select("id")
    .eq("user_id", user.id)
    .eq("week_start", toDateString(mondayOf()))
    .maybeSingle();
  if (!plan) return { ok: false as const };

  const { error } = await supabase.from("weekly_feedback").upsert(
    {
      plan_id: plan.id,
      effort: data.effort,
      budget_fit: data.budget_fit,
      variety: data.variety,
      notes: data.notes || null,
    },
    { onConflict: "plan_id" },
  );
  if (error) {
    console.error("[checkin] upsert failed:", error.message);
    return { ok: false as const };
  }

  revalidatePath(`/${locale}/checkin`);
  return { ok: true as const };
}
