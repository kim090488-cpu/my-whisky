"use client";

import { useEffect, useState } from "react";
import { Share2, Check, Link as LinkIcon } from "lucide-react";
import { useTranslations } from "next-intl";

type Props = {
  title: string;
  text?: string;
  url: string;
  label?: string;
  className?: string;
};

export function ShareButton({ title, text, url, label, className }: Props) {
  const t = useTranslations("components.share");
  const effectiveLabel = label ?? t("defaultLabel");
  const [copied, setCopied] = useState(false);
  const [sharing, setSharing] = useState(false);
  const [hasNativeShare, setHasNativeShare] = useState(false);

  useEffect(() => {
    setHasNativeShare(
      typeof navigator !== "undefined" && typeof navigator.share === "function",
    );
  }, []);

  async function handleShare() {
    if (sharing) return;
    setSharing(true);

    const absoluteUrl = url.startsWith("http") ? url : `https://dswhiskey.com${url}`;

    try {
      // 모바일·Safari는 native share sheet, iOS에서 가장 자연스러움
      if (typeof navigator !== "undefined" && typeof navigator.share === "function") {
        try {
          await navigator.share({ title, text, url: absoluteUrl });
        } catch (err) {
          // AbortError = 유저가 공유 취소. 정상 흐름이라 fallback 안 함
          if (!(err instanceof Error) || err.name !== "AbortError") {
            await copyToClipboard(absoluteUrl);
          }
        }
      } else {
        // Chrome desktop 등 — 클립보드 복사 fallback
        await copyToClipboard(absoluteUrl);
      }
    } finally {
      setSharing(false);
    }
  }

  async function copyToClipboard(value: string) {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // clipboard API 실패 시 — 프롬프트 fallback
      window.prompt(t("copyPrompt"), value);
    }
  }

  return (
    <button
      type="button"
      onClick={handleShare}
      disabled={sharing}
      aria-label={copied ? t("copiedAria") : effectiveLabel}
      className={
        className ??
        "inline-flex items-center gap-1.5 rounded-md border border-border bg-card/40 px-3 py-1 text-xs text-muted-foreground transition-colors hover:border-foreground/40 hover:text-foreground disabled:opacity-60"
      }
    >
      {copied ? (
        <>
          <Check className="size-3.5" />
          <span>{t("copied")}</span>
        </>
      ) : (
        <>
          {hasNativeShare ? (
            <Share2 className="size-3.5" />
          ) : (
            <LinkIcon className="size-3.5" />
          )}
          <span>{effectiveLabel}</span>
        </>
      )}
    </button>
  );
}
