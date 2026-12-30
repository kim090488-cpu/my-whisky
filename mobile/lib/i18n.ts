// i18n-js 인스턴스 + 번역 리소스 로드.
// locale은 I18nProvider에서 결정하고 setLocale로 주입한다.
import { I18n } from "i18n-js";
import ko from "../messages/ko.json";
import en from "../messages/en.json";
import ja from "../messages/ja.json";

export const SUPPORTED_LOCALES = ["ko", "en", "ja"] as const;
export type Locale = (typeof SUPPORTED_LOCALES)[number];
export const DEFAULT_LOCALE: Locale = "ko";

export const i18n = new I18n({ ko, en, ja });
i18n.defaultLocale = DEFAULT_LOCALE;
i18n.enableFallback = true;
i18n.locale = DEFAULT_LOCALE;

export function isSupportedLocale(x: string | null | undefined): x is Locale {
  return x === "ko" || x === "en" || x === "ja";
}
