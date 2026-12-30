"use client";

import { useState, useCallback, useTransition } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Languages } from "lucide-react";

type EntityType = "tasting" | "community_post" | "moment" | "comment";
type TargetLang = "en" | "ja";

type Props = {
  entityType: EntityType;
  entityId: string;
  field: string;      // notes/nose/palate/finish/body/caption/content
  text: string;       // 원문 (ko). 비어있으면 버튼 렌더링 X — 상위에서 처리 권장
  targetLang?: TargetLang;
  className?: string;
  // 번역이 본문을 완전히 덮어쓸 때 true. 기본은 inline 추가 표시.
  // (화면 레이아웃에 따라 상위에서 결정)
  onTranslated?: (translated: string) => void;
};

type State =
  | { kind: "idle" }
  | { kind: "pending" }
  | { kind: "ok"; translated: string }
  | { kind: "error"; message: string };

export function TranslateButton({
  entityType,
  entityId,
  field,
  text,
  targetLang,
  className,
  onTranslated,
}: Props) {
  const t = useTranslations("translate");
  const locale = useLocale();
  // UI locale 기반 기본값 — ko 유저는 영어로, 그 외는 자기 UI 언어로
  const effectiveTarget: TargetLang =
    targetLang ?? (locale === "ja" ? "ja" : "en");
  const [state, setState] = useState<State>({ kind: "idle" });
  const [showTranslated, setShowTranslated] = useState(false);
  const [, startTransition] = useTransition();

  const translate = useCallback(async () => {
    if (state.kind === "pending") return;
    if (state.kind === "ok") {
      // 이미 번역 받은 상태 → 토글만
      setShowTranslated((v) => !v);
      if (onTranslated && showTranslated === false) onTranslated(state.translated);
      return;
    }
    setState({ kind: "pending" });
    try {
      const res = await fetch("/api/translate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          entityType,
          entityId,
          field,
          text,
          targetLang: effectiveTarget,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        translated?: string;
        error?: string;
      };
      if (!res.ok) {
        const message =
          data.error === "user_hourly_limit" || data.error === "user_daily_limit"
            ? t("limitUser")
            : data.error === "global_daily_limit"
            ? t("limitGlobal")
            : t("error");
        setState({ kind: "error", message });
        return;
      }
      const translated = data.translated ?? "";
      if (!translated) {
        setState({ kind: "error", message: t("error") });
        return;
      }
      startTransition(() => {
        setState({ kind: "ok", translated });
        setShowTranslated(true);
        onTranslated?.(translated);
      });
    } catch {
      setState({ kind: "error", message: t("error") });
    }
  }, [entityType, entityId, field, text, effectiveTarget, state, showTranslated, t, onTranslated]);

  const label =
    state.kind === "pending"
      ? t("pending")
      : state.kind === "ok" && showTranslated
      ? t("showOriginal")
      : t("action");

  return (
    <div className={className ?? "mt-2 flex flex-col gap-1.5"}>
      <button
        type="button"
        onClick={translate}
        disabled={state.kind === "pending"}
        className="inline-flex w-fit items-center gap-1 rounded-full border border-border bg-card/40 px-2.5 py-0.5 text-xs text-muted-foreground transition-colors hover:border-foreground/30 hover:text-foreground disabled:opacity-60"
      >
        <Languages className="size-3" />
        <span>{label}</span>
      </button>

      {state.kind === "error" && (
        <p className="text-xs text-destructive/80">{state.message}</p>
      )}

      {state.kind === "ok" && showTranslated && (
        <div className="rounded-md border border-border bg-card/30 p-3 text-sm leading-relaxed text-foreground/90">
          <div className="mb-1.5 text-[10px] font-medium uppercase tracking-wider text-muted-foreground/80">
            {t("translatedBadge")}
          </div>
          <p className="whitespace-pre-wrap">{state.translated}</p>
        </div>
      )}
    </div>
  );
}
