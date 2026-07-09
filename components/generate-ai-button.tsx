"use client";

import { useFormStatus } from "react-dom";
import { useTranslations } from "next-intl";
import { Loader2, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

/** Submit button for AI generation with a pending state (10–25 s calls). */
export function GenerateAiButton({ small }: { small?: boolean }) {
  const t = useTranslations("plan");
  const { pending } = useFormStatus();

  return (
    <Button
      type="submit"
      size={small ? "sm" : "default"}
      disabled={pending}
      className={cn(
        "gap-2 bg-coach text-white shadow-sm transition-transform hover:opacity-90 active:scale-[0.98]",
        pending && "opacity-80",
      )}
    >
      {pending ? (
        <Loader2 className="size-4 animate-spin" aria-hidden />
      ) : (
        <Sparkles className="size-4" aria-hidden />
      )}
      {pending ? t("generatingAi") : t("generateAi")}
    </Button>
  );
}
