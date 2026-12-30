import { defineRouting } from "next-intl/routing";

export const routing = defineRouting({
  locales: ["ko", "en", "ja"] as const,
  defaultLocale: "ko",
  // `/` = ko (prefix 없음), `/en/...` = 영문, `/ja/...` = 일본어
  localePrefix: "as-needed",
});

export type Locale = (typeof routing.locales)[number];
