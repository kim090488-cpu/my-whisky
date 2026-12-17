"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { createClient } from "@/lib/supabase/client";

export function DeleteAccountForm({ username }: { username: string }) {
  const router = useRouter();
  const t = useTranslations("settings.deleteAccount");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const confirmWord = t("confirmWord");
  const canSubmit = confirm.trim() === confirmWord;

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    if (!canSubmit) return;

    startTransition(async () => {
      const res = await fetch("/api/account/delete", { method: "POST" });
      if (!res.ok) {
        const body = (await res.json().catch(() => ({}))) as { error?: string };
        setError(body.error ?? t("error"));
        return;
      }
      // 클라이언트 세션도 클리어 (Realtime·localStorage)
      const supabase = createClient();
      await supabase.auth.signOut();
      router.replace("/?deleted=1");
      router.refresh();
    });
  }

  return (
    <form onSubmit={handleSubmit} className="mt-6 space-y-4">
      <div>
        <label htmlFor="confirm" className="text-xs text-muted-foreground">
          {t.rich("confirmPrompt", {
            strong: (chunks) => <span className="font-semibold text-rose-300">{chunks}</span>,
          })}
          {username && (
            <span className="ml-2 text-muted-foreground/70">
              {t("confirmAccount", { username })}
            </span>
          )}
        </label>
        <input
          id="confirm"
          type="text"
          value={confirm}
          onChange={(e) => setConfirm(e.target.value)}
          placeholder={t("confirmPlaceholder")}
          autoComplete="off"
          className="mt-1.5 w-full rounded-md border border-border bg-background px-3 py-2 text-sm text-foreground outline-none focus:border-rose-400/60"
        />
      </div>

      {error && (
        <p className="rounded-md border border-rose-500/40 bg-rose-500/10 px-3 py-2 text-xs text-rose-200">
          {error}
        </p>
      )}

      <button
        type="submit"
        disabled={!canSubmit || pending}
        className="inline-flex items-center justify-center rounded-md border border-rose-500/60 bg-rose-500/10 px-4 py-2 text-sm font-semibold text-rose-200 transition-colors hover:bg-rose-500/20 disabled:cursor-not-allowed disabled:opacity-50"
      >
        {pending ? t("pending") : t("submit")}
      </button>
    </form>
  );
}
