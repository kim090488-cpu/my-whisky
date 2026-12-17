"use client";

import { useState, useTransition } from "react";
import { AlertCircle, MailCheck } from "lucide-react";
import { useTranslations } from "next-intl";
import { requestPasswordReset } from "@/lib/auth/actions";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";

export function ForgotPasswordForm() {
  const t = useTranslations("auth");
  const [error, setError] = useState<string | null>(null);
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  if (sentTo) {
    return (
      <div className="flex flex-col items-center gap-3 rounded-md border border-border bg-card/40 p-6 text-center">
        <MailCheck className="size-8 text-primary" />
        <h2 className="font-serif text-lg">{t("forgotSentTitle")}</h2>
        <p className="text-sm text-muted-foreground">
          {t.rich("forgotSentBody", {
            email: sentTo,
            strong: (chunks) => <span className="font-medium text-foreground">{chunks}</span>,
          })}
        </p>
        <p className="mt-1 text-xs text-muted-foreground">
          {t("forgotSentSpam")}
        </p>
      </div>
    );
  }

  return (
    <form
      action={(fd) => {
        setError(null);
        startTransition(async () => {
          const res = await requestPasswordReset(fd);
          if (res?.error) setError(res.error);
          else if (res?.pending) setSentTo(res.email);
        });
      }}
      className="space-y-5"
    >
      <div className="space-y-2">
        <Label htmlFor="email">{t("email")}</Label>
        <Input
          id="email"
          name="email"
          type="email"
          required
          autoComplete="email"
          placeholder={t("forgotEmailPlaceholder")}
          className="h-10"
        />
      </div>

      {error && (
        <div className="flex items-start gap-2 rounded-md border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive">
          <AlertCircle className="mt-0.5 size-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      <Button
        type="submit"
        disabled={pending}
        size="lg"
        className="w-full h-11"
      >
        {pending ? t("forgotPending") : t("forgotSubmit")}
      </Button>
    </form>
  );
}
