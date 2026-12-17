"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Bug, Lightbulb, HelpCircle, MessageSquare } from "lucide-react";
import { useTranslations } from "next-intl";
import { submitFeedback, type FeedbackCategory } from "@/lib/feedback/actions";

const CATEGORY_ICONS: Record<FeedbackCategory, React.ReactNode> = {
  bug: <Bug className="size-3.5" />,
  suggestion: <Lightbulb className="size-3.5" />,
  question: <HelpCircle className="size-3.5" />,
  other: <MessageSquare className="size-3.5" />,
};

const CATEGORY_KEYS: FeedbackCategory[] = ["bug", "suggestion", "question", "other"];

export function FeedbackForm() {
  const router = useRouter();
  const t = useTranslations("settings.feedback");
  const [category, setCategory] = useState<FeedbackCategory>("suggestion");
  const [subject, setSubject] = useState("");
  const [body, setBody] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [okMsg, setOkMsg] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    setOkMsg(null);

    if (!subject.trim()) { setError(t("subjectRequired")); return; }
    if (!body.trim()) { setError(t("bodyRequired")); return; }

    const fd = new FormData();
    fd.set("category", category);
    fd.set("subject", subject.trim());
    fd.set("body", body.trim());

    startTransition(async () => {
      const res = await submitFeedback(fd);
      if (res?.error) {
        setError(res.error);
        return;
      }
      setOkMsg(t("success"));
      setSubject("");
      setBody("");
      router.refresh();
    });
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      <div className="space-y-2">
        <label className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
          {t("typeLabel")}
        </label>
        <div className="flex flex-wrap gap-2">
          {CATEGORY_KEYS.map((key) => {
            const active = category === key;
            return (
              <button
                key={key}
                type="button"
                onClick={() => setCategory(key)}
                className={
                  "inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs transition " +
                  (active
                    ? "border-primary/60 bg-primary/10 text-primary"
                    : "border-border text-muted-foreground hover:border-foreground/30 hover:text-foreground")
                }
              >
                {CATEGORY_ICONS[key]}
                {t(`categoryButton.${key}`)}
              </button>
            );
          })}
        </div>
      </div>

      <div className="space-y-2">
        <label className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
          {t("subjectLabel")} <span className="text-rose-400">{t("required")}</span>
        </label>
        <input
          value={subject}
          onChange={(e) => setSubject(e.target.value)}
          maxLength={200}
          placeholder={t("subjectPlaceholder")}
          className="w-full rounded-md border border-border bg-card/40 px-3 py-2 text-sm focus:border-primary focus:outline-none"
        />
        <div className="text-right text-[10px] text-muted-foreground">{subject.length}/200</div>
      </div>

      <div className="space-y-2">
        <label className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
          {t("bodyLabel")} <span className="text-rose-400">{t("required")}</span>
        </label>
        <textarea
          value={body}
          onChange={(e) => setBody(e.target.value)}
          maxLength={5000}
          rows={8}
          placeholder={t("bodyPlaceholder")}
          className="w-full rounded-md border border-border bg-card/40 px-3 py-2 text-sm focus:border-primary focus:outline-none"
        />
        <div className="text-right text-[10px] text-muted-foreground">{body.length}/5000</div>
      </div>

      {error && <p className="rounded bg-rose-500/10 p-2 text-sm text-rose-300">{error}</p>}
      {okMsg && <p className="rounded bg-emerald-500/10 p-2 text-sm text-emerald-300">{okMsg}</p>}

      <button
        type="submit"
        disabled={pending || !subject.trim() || !body.trim()}
        className="rounded-md bg-primary px-5 py-2.5 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-50"
      >
        {pending ? t("pending") : t("submit")}
      </button>
    </form>
  );
}
