"use client";

import { useEffect } from "react";
import { useTranslations } from "next-intl";
import { AlertTriangle } from "lucide-react";
import { Button } from "@/components/ui/button";

export default function LocaleError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const t = useTranslations("common");

  useEffect(() => {
    // Surface for local debugging; wired to Sentry in Phase 9.
    console.error(error);
  }, [error]);

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col items-center justify-center gap-5 px-6 text-center">
      <div className="flex size-14 items-center justify-center rounded-2xl bg-danger/10 text-danger">
        <AlertTriangle className="size-7" aria-hidden />
      </div>
      <div className="space-y-1.5">
        <h1 className="text-xl font-semibold tracking-tight">
          {t("somethingWrong")}
        </h1>
        <p className="text-sm text-muted-foreground">{t("errorDescription")}</p>
      </div>
      <Button
        onClick={reset}
        className="bg-primary text-primary-foreground hover:bg-primary-dark"
      >
        {t("tryAgain")}
      </Button>
    </main>
  );
}
