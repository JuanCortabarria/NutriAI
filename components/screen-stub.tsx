import { useTranslations } from "next-intl";

/** Phase 1 placeholder for screens that are built in later phases. */
export function ScreenStub({ title }: { title: string }) {
  const t = useTranslations("common");
  return (
    <main className="flex flex-col gap-4 px-6 py-6">
      <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
      <div className="rounded-xl border border-dashed border-border bg-surface p-4 text-sm text-muted-foreground">
        {t("comingSoon")}
      </div>
    </main>
  );
}
