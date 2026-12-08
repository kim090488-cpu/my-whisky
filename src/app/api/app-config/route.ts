import { NextResponse } from "next/server";

export const runtime = "edge";
export const dynamic = "force-static";
export const revalidate = 60;

/**
 * GET /api/app-config
 *
 * 모바일 앱 시작 시 호출. 현재 버전과 비교해서:
 *   - 현재 < min_supported → Hard block (업데이트 필수)
 *   - 현재 < latest but ≥ min_supported → Soft 알림 (닫을 수 있음)
 *   - 현재 ≥ latest → 아무것도 안 보임
 *
 * 환경변수로 관리 (Vercel Dashboard > Environment Variables):
 *   - APP_MIN_SUPPORTED_ANDROID: Hard block 기준 (예: "1.0.5")
 *   - APP_LATEST_ANDROID: 최신 버전 (예: "1.0.8")
 *   - APP_MIN_SUPPORTED_IOS / APP_LATEST_IOS: iOS 출시 후 사용
 *
 * 값 미설정 시 "0.0.0" → 모든 버전 통과 (사실상 비활성).
 */
export function GET() {
  const config = {
    android: {
      min_supported: process.env.APP_MIN_SUPPORTED_ANDROID ?? "0.0.0",
      latest: process.env.APP_LATEST_ANDROID ?? "0.0.0",
      store_url: "https://play.google.com/store/apps/details?id=com.mywhisky.app",
    },
    ios: {
      min_supported: process.env.APP_MIN_SUPPORTED_IOS ?? "0.0.0",
      latest: process.env.APP_LATEST_IOS ?? "0.0.0",
      // iOS 출시 후 App Store ID로 교체. 지금은 placeholder.
      store_url: "https://apps.apple.com/kr/app/id0",
    },
  };
  return NextResponse.json(config, {
    headers: {
      "Cache-Control": "public, max-age=60, s-maxage=60",
    },
  });
}
