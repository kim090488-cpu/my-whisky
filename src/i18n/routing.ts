import { defineRouting } from "next-intl/routing";

export const routing = defineRouting({
  locales: ["ko", "en"] as const,
  defaultLocale: "ko",
  // `/` = ko (prefix 없음), `/en/...` = 영문
  localePrefix: "as-needed",
});

export type Locale = (typeof routing.locales)[number];
