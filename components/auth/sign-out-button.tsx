import { getTranslations } from "next-intl/server";
import { Button } from "@/components/ui/button";

/** Progressive-enhancement sign-out: a plain form POST to /auth/signout. */
export async function SignOutButton({ locale }: { locale: string }) {
  const t = await getTranslations("auth");
  return (
    <form action="/auth/signout" method="post">
      <input type="hidden" name="locale" value={locale} />
      <Button type="submit" variant="outline" className="w-full">
        {t("signOut")}
      </Button>
    </form>
  );
}
