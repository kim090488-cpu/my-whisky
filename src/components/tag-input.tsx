"use client";

import { useState } from "react";
import { X } from "lucide-react";
import { useTranslations } from "next-intl";

type Props = {
  value: string[];
  onChange: (next: string[]) => void;
  max?: number;
  placeholder?: string;
  /** 자주 쓰는 태그 추천 (parent에서 loadTopTags로 서버 조회). */
  suggestions?: string[];
};

export function TagInput({
  value,
  onChange,
  max = 10,
  placeholder,
  suggestions,
}: Props) {
  const t = useTranslations("components.tagInput");
  const [draft, setDraft] = useState("");

  const filteredSuggestions = (suggestions ?? [])
    .filter((s) => !value.includes(s))
    .filter((s) => !draft || s.toLowerCase().includes(draft.toLowerCase()))
    .slice(0, 10);

  function add() {
    const tag = draft.trim();
    if (!tag || tag.length > 30) return;
    if (value.includes(tag)) {
      setDraft("");
      return;
    }
    if (value.length >= max) return;
    onChange([...value, tag]);
    setDraft("");
  }

  function remove(idx: number) {
    onChange(value.filter((_, i) => i !== idx));
  }

  function onKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === "Enter" || e.key === ",") {
      e.preventDefault();
      add();
      return;
    }
    if (e.key === "Backspace" && draft === "" && value.length > 0) {
      onChange(value.slice(0, -1));
    }
  }

  return (
    <div className="space-y-2">
      {value.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {value.map((tag, i) => (
            <span
              key={`${tag}-${i}`}
              className="inline-flex items-center gap-1 rounded-full border border-primary/35 bg-primary/10 px-2.5 py-1 text-xs text-primary"
            >
              #{tag}
              <button
                type="button"
                onClick={() => remove(i)}
                aria-label={t("removeAria", { tag })}
                className="inline-flex size-3.5 items-center justify-center rounded-full hover:bg-primary/20"
              >
                <X className="size-2.5" strokeWidth={2.5} />
              </button>
            </span>
          ))}
        </div>
      )}
      {value.length < max && (
        <div className="flex gap-2">
          <input
            type="text"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={onKeyDown}
            maxLength={30}
            placeholder={placeholder ?? t("defaultPlaceholder")}
            className="flex-1 rounded-md border border-border bg-background px-3 py-2 text-sm outline-none transition-colors focus:border-primary/50"
          />
          <button
            type="button"
            onClick={add}
            disabled={!draft.trim()}
            className="rounded-md bg-primary px-3 py-2 text-xs font-medium text-primary-foreground transition-colors hover:bg-primary/80 disabled:opacity-40"
          >
            {t("add")}
          </button>
        </div>
      )}

      {value.length < max && filteredSuggestions.length > 0 && (
        <div className="space-y-1">
          <p className="text-[10px] uppercase tracking-wide text-muted-foreground/70">
            {draft ? t("searchResult") : t("popular")}
          </p>
          <div className="flex flex-wrap gap-1">
            {filteredSuggestions.map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => {
                  if (value.length < max && !value.includes(s)) {
                    onChange([...value, s]);
                    setDraft("");
                  }
                }}
                className="inline-flex items-center rounded-full border border-border/60 bg-neutral-900/40 px-2 py-0.5 text-[11px] text-muted-foreground transition-colors hover:border-primary/40 hover:bg-primary/5 hover:text-primary"
              >
                #{s}
              </button>
            ))}
          </div>
        </div>
      )}

      <p className="text-[10px] text-muted-foreground">
        {t("hint", { count: value.length, max })}
      </p>
    </div>
  );
}

export function TagChips({
  tags,
  className,
  max,
}: {
  tags: string[] | null | undefined;
  className?: string;
  max?: number;
}) {
  const list = tags ?? [];
  if (list.length === 0) return null;
  const shown = typeof max === "number" ? list.slice(0, max) : list;
  const more = typeof max === "number" ? list.length - shown.length : 0;
  return (
    <div className={"flex flex-wrap gap-1 " + (className ?? "")}>
      {shown.map((t, i) => (
        <span
          key={`${t}-${i}`}
          className="inline-flex items-center rounded-full border border-primary/25 bg-primary/[0.06] px-2 py-0.5 text-[10px] text-primary/90"
        >
          #{t}
        </span>
      ))}
      {more > 0 && (
        <span className="inline-flex items-center rounded-full border border-border px-2 py-0.5 text-[10px] text-muted-foreground">
          +{more}
        </span>
      )}
    </div>
  );
}
