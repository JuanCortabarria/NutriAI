"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { Loader2, Mail } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/client";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
// Google sign-in is shown only once the provider is actually enabled in
// Supabase; disabled for now so we don't render a button that errors.
const GOOGLE_ENABLED = process.env.NEXT_PUBLIC_ENABLE_GOOGLE_AUTH === "true";

function GoogleIcon() {
  return (
    <svg viewBox="0 0 24 24" className="size-4" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M23.06 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h6.2a5.3 5.3 0 0 1-2.3 3.48v2.88h3.72c2.18-2 3.44-4.96 3.44-8.37Z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.1 0 5.7-1.03 7.6-2.78l-3.72-2.88c-1.03.69-2.35 1.1-3.88 1.1-2.98 0-5.5-2.01-6.4-4.72H1.76v2.97A12 12 0 0 0 12 24Z"
      />
      <path
        fill="#FBBC05"
        d="M5.6 14.72a7.2 7.2 0 0 1 0-4.44V7.31H1.76a12 12 0 0 0 0 10.38l3.84-2.97Z"
      />
      <path
        fill="#EA4335"
        d="M12 4.75c1.68 0 3.19.58 4.38 1.71l3.28-3.28C17.7 1.2 15.1 0 12 0A12 12 0 0 0 1.76 7.31l3.84 2.97C6.5 6.76 9.02 4.75 12 4.75Z"
      />
    </svg>
  );
}

export function SignInForm({ locale }: { locale: string }) {
  const t = useTranslations("auth");
  const [email, setEmail] = useState("");
  const [googleLoading, setGoogleLoading] = useState(false);
  const [emailLoading, setEmailLoading] = useState(false);

  const callbackUrl = () =>
    `${window.location.origin}/auth/callback?next=${encodeURIComponent(
      `/${locale}/plan`,
    )}`;

  async function handleGoogle() {
    if (!isSupabaseConfigured) {
      toast.error(t("notConfigured"));
      return;
    }
    setGoogleLoading(true);
    try {
      const supabase = createClient();
      const { error } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: { redirectTo: callbackUrl() },
      });
      if (error) throw error;
      // On success the browser is redirected to Google.
    } catch {
      toast.error(t("googleError"));
      setGoogleLoading(false);
    }
  }

  async function handleMagicLink(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const value = email.trim();
    if (!EMAIL_RE.test(value)) {
      toast.error(t("invalidEmail"));
      return;
    }
    if (!isSupabaseConfigured) {
      toast.error(t("notConfigured"));
      return;
    }
    setEmailLoading(true);
    try {
      const supabase = createClient();
      const { error } = await supabase.auth.signInWithOtp({
        email: value,
        options: { emailRedirectTo: callbackUrl(), shouldCreateUser: true },
      });
      if (error) throw error;
      toast.success(t("magicLinkSent"));
      setEmail("");
    } catch {
      toast.error(t("magicLinkError"));
    } finally {
      setEmailLoading(false);
    }
  }

  return (
    <div className="flex flex-col gap-4">
      {GOOGLE_ENABLED ? (
        <>
          <Button
            type="button"
            variant="outline"
            className="h-11 w-full gap-2"
            onClick={handleGoogle}
            disabled={googleLoading}
          >
            {googleLoading ? (
              <Loader2 className="size-4 animate-spin" aria-hidden />
            ) : (
              <GoogleIcon />
            )}
            {t("continueWithGoogle")}
          </Button>

          <div className="flex items-center gap-3 text-xs text-muted-foreground">
            <span className="h-px flex-1 bg-border" />
            {t("or")}
            <span className="h-px flex-1 bg-border" />
          </div>
        </>
      ) : null}

      <form onSubmit={handleMagicLink} className="flex flex-col gap-2.5">
        <Label htmlFor="email" className="text-sm font-medium">
          {t("emailLabel")}
        </Label>
        <div className="relative">
          <Mail
            className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
            aria-hidden
          />
          <Input
            id="email"
            type="email"
            inputMode="email"
            autoComplete="email"
            placeholder={t("emailPlaceholder")}
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="h-11 pl-9"
          />
        </div>
        <Button
          type="submit"
          className="mt-1 h-11 w-full gap-2 bg-primary text-primary-foreground shadow-sm transition-transform hover:bg-primary-dark active:scale-[0.98]"
          disabled={emailLoading}
        >
          {emailLoading ? (
            <>
              <Loader2 className="size-4 animate-spin" aria-hidden />
              {t("sending")}
            </>
          ) : (
            t("sendMagicLink")
          )}
        </Button>
      </form>
    </div>
  );
}
