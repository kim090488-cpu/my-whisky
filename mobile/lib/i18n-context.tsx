import { createContext, useContext, useEffect, useMemo, useState, useCallback } from "react";
import type { ReactNode } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import * as Localization from "expo-localization";
import { i18n, DEFAULT_LOCALE, isSupportedLocale, type Locale } from "./i18n";

const STORAGE_KEY = "mw_locale_pref_v1";

// "system" = 디바이스 언어 사용, 그 외 = 명시적 override
type Preference = Locale | "system";

type I18nContextValue = {
  locale: Locale;              // 현재 적용된 locale
  preference: Preference;      // 유저 설정값
  setPreference: (p: Preference) => Promise<void>;
  t: (key: string, params?: Record<string, unknown>) => string;
  ready: boolean;              // AsyncStorage 로드 완료 여부
};

const I18nContext = createContext<I18nContextValue | null>(null);

function deviceLocale(): Locale {
  const code = (Localization.getLocales()?.[0]?.languageCode ?? "").toLowerCase();
  return isSupportedLocale(code) ? code : DEFAULT_LOCALE;
}

function resolve(pref: Preference): Locale {
  return pref === "system" ? deviceLocale() : pref;
}

export function I18nProvider({ children }: { children: ReactNode }) {
  const [preference, setPreferenceState] = useState<Preference>("system");
  const [locale, setLocale] = useState<Locale>(() => resolve("system"));
  const [ready, setReady] = useState(false);

  // 앱 시작 시 저장된 preference 로드
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const saved = await AsyncStorage.getItem(STORAGE_KEY);
        const p: Preference =
          saved === "ko" || saved === "en" || saved === "ja" || saved === "system"
            ? saved
            : "system";
        if (cancelled) return;
        setPreferenceState(p);
        const next = resolve(p);
        setLocale(next);
        i18n.locale = next;
      } catch {
        // 실패해도 기본값 유지
      } finally {
        if (!cancelled) setReady(true);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const setPreference = useCallback(async (p: Preference) => {
    setPreferenceState(p);
    const next = resolve(p);
    setLocale(next);
    i18n.locale = next;
    try {
      await AsyncStorage.setItem(STORAGE_KEY, p);
    } catch {
      // 저장 실패 — 세션 중엔 동작, 재시작 후 초기화
    }
  }, []);

  const t = useCallback(
    (key: string, params?: Record<string, unknown>) => {
      // next-intl(웹)과 메시지 파일을 공유하기 위해 single-brace `{foo}` 치환을
      // 직접 수행한다. i18n-js의 기본 `{{foo}}` 패턴은 안 쓴다 — 템플릿만 꺼내서 변환.
      const raw = i18n.t(key);
      if (!params) return raw;
      // 웹(next-intl)의 single-brace와 i18n-js의 double-brace 모두 허용 → 공유 메시지 파일 호환.
      return raw.replace(/\{\{?(\w+)\}?\}/g, (_, k: string) => {
        const v = params[k];
        return v === undefined || v === null ? "" : String(v);
      });
    },
    // locale 바뀌면 i18n.locale도 바뀌었으므로 참조 갱신
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [locale],
  );

  const value = useMemo<I18nContextValue>(
    () => ({ locale, preference, setPreference, t, ready }),
    [locale, preference, setPreference, t, ready],
  );

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n(): I18nContextValue {
  const ctx = useContext(I18nContext);
  if (!ctx) throw new Error("useI18n must be used within I18nProvider");
  return ctx;
}

// 얕은 바인딩 — t("whisky.list.title") 식으로 쓸 때 편의용.
export function useTranslation(namespace?: string) {
  const { t, locale, preference, setPreference } = useI18n();
  const nt = useCallback(
    (key: string, params?: Record<string, unknown>) =>
      t(namespace ? `${namespace}.${key}` : key, params),
    [t, namespace],
  );
  return { t: nt, locale, preference, setPreference };
}
