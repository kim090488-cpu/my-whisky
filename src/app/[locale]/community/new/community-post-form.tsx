"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import {
  createCommunityPost,
  updateCommunityPost,
  type CommunityCategory,
} from "@/lib/community/actions";

export type CommunityFormInitial = {
  id: string;
  category: CommunityCategory;
  title: string;
  body: string;
};

export function CommunityPostForm({ initial }: { initial: CommunityFormInitial | null }) {
  const router = useRouter();
  const t = useTranslations("community.form");
  const tCat = useTranslations("community.category");
  const isEdit = !!initial;
  const [category, setCategory] = useState<CommunityCategory>(initial?.category ?? "free");
  const [title, setTitle] = useState(initial?.title ?? "");
  const [body, setBody] = useState(initial?.body ?? "");
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const CATEGORIES: Array<{ v: CommunityCategory; label: string }> = [
    { v: "question", label: tCat("question") },
    { v: "recommendation", label: tCat("recommendation") },
    { v: "tip", label: tCat("tip") },
    { v: "free", label: tCat("free") },
  ];

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (pending) return;
    const titleT = title.trim();
    const bodyT = body.trim();
    if (titleT.length < 1) return setError(t("errorTitleRequired"));
    if (titleT.length > 200) return setError(t("errorTitleMax"));
    if (bodyT.length < 1) return setError(t("errorBodyRequired"));
    if (bodyT.length > 10000) return setError(t("errorBodyMax"));
    setError(null);

    const fd = new FormData();
    fd.set("category", category);
    fd.set("title", titleT);
    fd.set("body", bodyT);
    if (isEdit && initial) fd.set("post_id", initial.id);

    startTransition(async () => {
      const res = isEdit ? await updateCommunityPost(fd) : await createCommunityPost(fd);
      if (res && "error" in res && res.error) {
        setError(res.error);
        return;
      }
      // 성공 시 서버 액션이 redirect — 여기 도달하지 않음
    });
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      <div className="space-y-2">
        <Label>{t("categoryLabel")}</Label>
        <div className="flex flex-wrap gap-1.5">
          {CATEGORIES.map((c) => {
            const active = category === c.v;
            return (
              <button
                key={c.v}
                type="button"
                onClick={() => setCategory(c.v)}
                className={
                  "rounded-full border px-3 py-1.5 text-xs transition-colors " +
                  (active
                    ? "border-amber-400 bg-amber-400/10 text-amber-300 font-medium"
                    : "border-border bg-card/40 text-muted-foreground hover:border-foreground/30 hover:text-foreground")
                }
              >
                {c.label}
              </button>
            );
          })}
        </div>
      </div>

      <div className="space-y-2">
        <Label>{t("titleLabel")}</Label>
        <input
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          maxLength={200}
          placeholder={t("titlePlaceholder")}
          className="w-full rounded-md border border-border bg-card px-3 py-2 text-sm focus:border-amber-400 focus:outline-none"
        />
      </div>

      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <Label>{t("bodyLabel")}</Label>
          <span className="text-xs text-muted-foreground/70 tabular-nums">
            {t("bodyCount", { count: body.length })}
          </span>
        </div>
        <textarea
          value={body}
          onChange={(e) => setBody(e.target.value)}
          maxLength={10000}
          rows={12}
          placeholder={t("bodyPlaceholder")}
          className="w-full resize-y rounded-md border border-border bg-card px-3 py-2 text-sm leading-relaxed focus:border-amber-400 focus:outline-none"
        />
      </div>

      {error && <p className="text-sm text-red-300">{error}</p>}

      <div className="flex items-center gap-2">
        <button
          type="submit"
          disabled={pending || !title.trim() || !body.trim()}
          className="rounded-md bg-amber-400 px-4 py-2 text-sm font-medium text-neutral-950 transition-colors hover:bg-amber-300 disabled:opacity-50"
        >
          {pending ? t("submitPending") : isEdit ? t("submitEdit") : t("submitCreate")}
        </button>
        <button
          type="button"
          onClick={() => router.back()}
          className="text-sm text-muted-foreground transition-colors hover:text-foreground"
        >
          {t("cancel")}
        </button>
      </div>
    </form>
  );
}

function Label({ children }: { children: React.ReactNode }) {
  return (
    <label className="block text-[11px] font-medium uppercase tracking-[0.16em] text-muted-foreground">
      {children}
    </label>
  );
}
