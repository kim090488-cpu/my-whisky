import Link from "next/link";
import { AlertCircle } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { LoginForm } from "./login-form";
import { OAuthButtons } from "./oauth-buttons";

type Props = {
  searchParams: Promise<{ error?: string }>;
};

async function translateUrlError(raw: string): Promise<string> {
  const t = await getTranslations("auth.urlErrors");
  const s = raw.toLowerCase();
  if (s === "verify_bad_request") return t("verifyBadRequest");
  if (s === "oauth_no_code") return t("oauthNoCode");
  if (s.includes("otp") && s.includes("expired")) return t("otpExpired");
  if (s.includes("invalid") && s.includes("token")) return t("invalidToken");
  if (s.includes("access_denied")) return t("accessDenied");
  return raw;
}

export default async function LoginPage({ searchParams }: Props) {
  const sp = await searchParams;
  const errorMsg = sp.error ? await translateUrlError(sp.error) : null;
  const t = await getTranslations("auth");

  return (
    <main className="mx-auto flex max-w-md flex-col items-stretch px-4 py-20 sm:py-28">
      <div className="text-center">
        <h1 className="font-serif text-4xl tracking-tight">{t("loginTitle")}</h1>
        <p className="mt-2 text-sm text-muted-foreground">{t("loginDesc")}</p>
      </div>

      <div className="mt-10 rounded-xl border border-border bg-card/50 p-7 shadow-lg shadow-black/10">
        {errorMsg && (
          <div className="mb-5 flex items-start gap-2 rounded-md border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive">
            <AlertCircle className="mt-0.5 size-4 shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}
        <OAuthButtons />
        <div className="my-6 flex items-center gap-3">
          <div className="h-px flex-1 bg-border" />
          <span className="text-xs text-muted-foreground">{t("or")}</span>
          <div className="h-px flex-1 bg-border" />
        </div>
        <LoginForm />
      </div>

      <p className="mt-6 text-center text-sm text-muted-foreground">
        {t("noAccount")}{" "}
        <Link href="/signup" className="font-medium text-primary transition-opacity hover:opacity-80">
          {t("signupLink")}
        </Link>
      </p>
    </main>
  );
}
