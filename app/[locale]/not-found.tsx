import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";

export default function LocaleNotFound() {
  const t = useTranslations("common");
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col items-center justify-center gap-4 px-6 text-center">
      <p className="text-5xl font-semibold text-primary">404</p>
      <Link
        href="/"
        className="text-sm font-medium underline underline-offset-4"
      >
        {t("back")}
      </Link>
    </main>
  );
}
