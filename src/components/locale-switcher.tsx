"use client";

import { useLocale, useTranslations } from "next-intl";
import { useRouter, usePathname } from "@/i18n/navigation";
import { useParams } from "next/navigation";
import { useTransition } from "react";
import { Languages } from "lucide-react";
import { routing } from "@/i18n/routing";

const LABEL: Record<(typeof routing.locales)[number], string> = {
  ko: "한국어",
  en: "English",
  ja: "日本語",
};

export function LocaleSwitcher() {
  const t = useTranslations("common");
  const locale = useLocale();
  const router = useRouter();
  const pathname = usePathname();
  const params = useParams();
  const [isPending, startTransition] = useTransition();

  function onChange(nextLocale: string) {
    startTransition(() => {
      router.replace(
        // @ts-expect-error — pathname/params는 현재 경로에 대응된다
        { pathname, params },
        { locale: nextLocale },
      );
    });
  }

  return (
    <label
      className="inline-flex shrink-0 items-center gap-1 rounded-full border border-border bg-card/40 px-2 py-1 text-xs text-muted-foreground transition-colors hover:border-foreground/30 hover:text-foreground"
      aria-label={t("language")}
    >
      <Languages className="size-3.5" aria-hidden />
      <select
        value={locale}
        onChange={(e) => onChange(e.target.value)}
        disabled={isPending}
        className="bg-transparent text-foreground outline-none"
      >
        {routing.locales.map((loc) => (
          <option key={loc} value={loc} className="bg-background text-foreground">
            {LABEL[loc]}
          </option>
        ))}
      </select>
    </label>
  );
}
