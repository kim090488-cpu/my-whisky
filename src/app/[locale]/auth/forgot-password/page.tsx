import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { ForgotPasswordForm } from "./forgot-form";

export default async function ForgotPasswordPage() {
  const t = await getTranslations("auth");
  return (
    <main className="mx-auto flex max-w-md flex-col items-stretch px-4 py-20 sm:py-28">
      <div className="text-center">
        <h1 className="font-serif text-4xl tracking-tight">{t("forgotTitle")}</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          {t("forgotDesc")}
        </p>
      </div>

      <div className="mt-10 rounded-xl border border-border bg-card/50 p-7 shadow-lg shadow-black/10">
        <ForgotPasswordForm />
      </div>

      <p className="mt-6 text-center text-sm text-muted-foreground">
        <Link href="/login" className="font-medium text-primary transition-opacity hover:opacity-80">
          {t("forgotBackToLogin")}
        </Link>
      </p>
    </main>
  );
}
