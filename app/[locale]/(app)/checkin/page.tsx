import { getTranslations, setRequestLocale } from "next-intl/server";
import { CalendarDays } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { Screen } from "@/components/layout/screen";
import { PageHeader } from "@/components/layout/page-header";
import { EmptyState } from "@/components/empty-state";
import { CheckinForm } from "@/components/checkin-form";
import { createClient, requireUser } from "@/lib/supabase/server";
import { mondayOf, toDateString } from "@/lib/week";
import type { LocaleParams } from "@/i18n/types";

export default async function CheckinPage({ params }: LocaleParams) {
  const { locale } = await params;
  setRequestLocale(locale);

  const user = await requireUser(locale);
  const supabase = await createClient();

  const { data: plan } = await supabase
    .from("plans")
    .select("id, weekly_feedback(effort, budget_fit, variety, notes)")
    .eq("user_id", user.id)
    .eq("week_start", toDateString(mondayOf()))
    .maybeSingle();

  const t = await getTranslations("checkin");

  if (!plan) {
    return (
      <Screen>
        <PageHeader title={t("title")} />
        <EmptyState
          icon={CalendarDays}
          title={t("emptyTitle")}
          description={t("emptyDescription")}
          action={
            <Link
              href="/plan"
              className="inline-flex h-10 items-center rounded-lg bg-primary px-4 text-sm font-medium text-primary-foreground shadow-sm transition-colors hover:bg-primary-dark"
            >
              {t("goToPlan")}
            </Link>
          }
        />
      </Screen>
    );
  }

  const feedback = (
    plan as unknown as {
      weekly_feedback: {
        effort: string | null;
        budget_fit: string | null;
        variety: string | null;
        notes: string | null;
      } | null;
    }
  ).weekly_feedback;

  return (
    <Screen>
      <PageHeader title={t("title")} description={t("subtitle")} />
      <CheckinForm
        locale={locale}
        initial={{
          effort: feedback?.effort ?? null,
          budget_fit: feedback?.budget_fit ?? null,
          variety: feedback?.variety ?? null,
          notes: feedback?.notes ?? null,
        }}
      />
    </Screen>
  );
}
