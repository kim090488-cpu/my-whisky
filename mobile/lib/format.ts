import { i18n } from "@/lib/i18n";
import type { WhiskyCountry, CaskType, CollectionStatus, BottlerKind, PriceSource } from "@/types/database";

// 번역 리소스를 Proxy로 감싸서 매 접근마다 현재 locale 기준 라벨을 돌려준다.
// Record<T, string> 타입은 유지하면서 reactive(각 호출마다 fresh lookup).

function makeLabelMap<T extends string>(ns: string): Record<T, string> {
  return new Proxy({} as Record<T, string>, {
    get: (_t, prop: string) => i18n.t(`${ns}.${prop}`),
  });
}

function unit(key: string, n: number | string): string {
  const raw = i18n.t(`labels.units.${key}`);
  return raw.replace(/\{\{?n\}?\}/, String(n));
}

export const PRICE_SOURCE_LABEL: Record<PriceSource, string> = makeLabelMap<PriceSource>("labels.priceSource");

export function formatPrice(amount: number, currency: string = "KRW"): string {
  if (currency === "KRW") return unit("priceKrw", Math.round(amount).toLocaleString());
  if (currency === "USD") return unit("priceUsd", amount.toLocaleString());
  return i18n.t("labels.units.priceGeneric")
    .replace(/\{\{?n\}?\}/, amount.toLocaleString())
    .replace(/\{\{?currency\}?\}/, currency);
}

export const COUNTRY_LABEL: Record<WhiskyCountry, string> = makeLabelMap<WhiskyCountry>("labels.country");

export const COUNTRY_FLAG: Record<WhiskyCountry, string> = {
  scotland: "🏴󠁧󠁢󠁳󠁣󠁴󠁿",
  ireland: "🇮🇪",
  usa: "🇺🇸",
  canada: "🇨🇦",
  japan: "🇯🇵",
  india: "🇮🇳",
  taiwan: "🇹🇼",
  australia: "🇦🇺",
  france: "🇫🇷",
  sweden: "🇸🇪",
  germany: "🇩🇪",
  south_korea: "🇰🇷",
  other: "🏳️",
};

export const CASK_LABEL: Record<CaskType, string> = makeLabelMap<CaskType>("labels.cask");

export const BOTTLER_LABEL: Record<BottlerKind, string> = makeLabelMap<BottlerKind>("labels.bottler");

export const COLLECTION_LABEL: Record<CollectionStatus, string> = makeLabelMap<CollectionStatus>("labels.collection");

export function formatAge(age: number | null): string {
  return age === null ? i18n.t("labels.units.nas") : unit("ageYears", age);
}

export function formatAbv(abv: number | null): string {
  return abv === null ? "—" : unit("abv", abv);
}

export function formatScore(score: number | null): string {
  return score === null ? "—" : unit("scorePoints", score);
}

// updated_at이 created_at보다 명확히 늦으면(=5초 초과) 편집된 것으로 판단.
// 트리거로 생성 직후 updated_at이 밀리초 단위로 살짝 다를 수 있어 안전 마진.
export function isEdited(createdAt: string | null | undefined, updatedAt: string | null | undefined): boolean {
  if (!createdAt || !updatedAt) return false;
  const c = new Date(createdAt).getTime();
  const u = new Date(updatedAt).getTime();
  return u - c > 5_000;
}
