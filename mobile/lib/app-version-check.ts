import Constants from "expo-constants";
import { Platform } from "react-native";

const API_BASE = process.env.EXPO_PUBLIC_API_BASE ?? "https://dswhiskey.com";

type PlatformConfig = {
  min_supported: string;
  latest: string;
  store_url: string;
};

type AppConfig = {
  android: PlatformConfig;
  ios: PlatformConfig;
};

export type VersionStatus =
  | { kind: "ok" }
  | { kind: "soft"; latest: string; current: string; storeUrl: string }
  | { kind: "hard"; minSupported: string; current: string; storeUrl: string };

/**
 * semver 비교: a < b이면 음수, 같으면 0, 더 크면 양수.
 * major.minor.patch만 지원 (prerelease 미지원).
 */
function compareVersion(a: string, b: string): number {
  const pa = a.split(".").map((n) => parseInt(n, 10) || 0);
  const pb = b.split(".").map((n) => parseInt(n, 10) || 0);
  for (let i = 0; i < Math.max(pa.length, pb.length); i++) {
    const diff = (pa[i] ?? 0) - (pb[i] ?? 0);
    if (diff !== 0) return diff;
  }
  return 0;
}

export async function checkAppVersion(): Promise<VersionStatus> {
  try {
    const current = Constants.expoConfig?.version ?? "0.0.0";
    const res = await fetch(`${API_BASE}/api/app-config`, {
      // 캐시로 중복 조회 줄이기 (단 30초)
      // RN fetch는 Cache API 미지원이지만 Expo가 처리
    });
    if (!res.ok) return { kind: "ok" };
    const config = (await res.json()) as AppConfig;

    const platformConfig = Platform.OS === "ios" ? config.ios : config.android;
    const { min_supported, latest, store_url } = platformConfig;

    if (compareVersion(current, min_supported) < 0) {
      return { kind: "hard", minSupported: min_supported, current, storeUrl: store_url };
    }
    if (compareVersion(current, latest) < 0) {
      return { kind: "soft", latest, current, storeUrl: store_url };
    }
    return { kind: "ok" };
  } catch {
    // 네트워크 에러 등 — 체크 실패 시 통과 (앱 사용 가능)
    return { kind: "ok" };
  }
}
