"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { AlertCircle, CheckCircle2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { changePassword } from "@/lib/auth/actions";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";

export function ChangePasswordForm() {
  const router = useRouter();
  const t = useTranslations("settings.password");
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const [pending, startTransition] = useTransition();

  if (done) {
    return (
      <div className="flex flex-col items-center gap-3 rounded-md border border-border bg-card/40 p-6 text-center">
        <CheckCircle2 className="size-8 text-primary" />
        <h2 className="font-serif text-lg">{t("doneTitle")}</h2>
        <p className="text-sm text-muted-foreground">
          {t("doneBody")}
        </p>
        <Button onClick={() => router.push("/me")} size="sm" className="mt-2">
          {t("goToProfile")}
        </Button>
      </div>
    );
  }

  return (
    <form
      action={(fd) => {
        setError(null);
        startTransition(async () => {
          const res = await changePassword(fd);
          if (res?.error) setError(res.error);
          else if (res?.ok) setDone(true);
        });
      }}
      className="space-y-5"
    >
      <div className="space-y-2">
        <Label htmlFor="password">{t("newLabel")}</Label>
        <Input
          id="password"
          name="password"
          type="password"
          required
          minLength={8}
          autoComplete="new-password"
          placeholder={t("placeholder")}
          className="h-10"
        />
      </div>
      <div className="space-y-2">
        <Label htmlFor="password_confirm">{t("confirmLabel")}</Label>
        <Input
          id="password_confirm"
          name="password_confirm"
          type="password"
          required
          minLength={8}
          autoComplete="new-password"
          placeholder={t("placeholderConfirm")}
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
        {pending ? t("pending") : t("submit")}
      </Button>
    </form>
  );
}
