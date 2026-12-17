"use client";

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { X, Wine } from "lucide-react";

const STORAGE_KEY = "ds_age_notice_dismissed_v1";

export function AgeNotice() {
  const t = useTranslations("age");
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined") return;
    try {
      if (!localStorage.getItem(STORAGE_KEY)) setVisible(true);
    } catch {
      // private mode
    }
  }, []);

  function dismiss() {
    setVisible(false);
    try {
      localStorage.setItem(STORAGE_KEY, "1");
    } catch {
      // ignore
    }
  }

  if (!visible) return null;

  return (
    <div className="border-b border-amber-400/20 bg-amber-400/5">
      <div className="mx-auto flex max-w-7xl items-center gap-3 px-4 py-2 text-xs text-amber-200 sm:px-6">
        <Wine className="size-3.5 shrink-0" />
        <p className="flex-1 leading-5">
          {t("lead")}{" "}
          <strong className="font-semibold text-amber-100">{t("limit")}</strong>
          {t("suffix")}
        </p>
        <button
          type="button"
          onClick={dismiss}
          aria-label={t("dismiss")}
          className="shrink-0 rounded p-1 text-amber-300/70 transition-colors hover:text-amber-100"
        >
          <X className="size-3.5" />
        </button>
      </div>
    </div>
  );
}
