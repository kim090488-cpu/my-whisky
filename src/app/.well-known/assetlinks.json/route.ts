// Android Digital Asset Links (App Links)
// https://developer.android.com/training/app-links/verify-android-applinks
//
// package_name + sha256_cert_fingerprints 조합이 매칭되면 OS가 해당 URL을 앱으로 넘김.
// fingerprint는 Play Console > 앱 서명 > 앱 서명 키 증명서 > SHA-256 지문 복사.

export const dynamic = "force-static";
export const revalidate = 3600;

const PACKAGE_NAME = "com.mywhisky.app";

// EAS Dashboard > Credentials > Android > production keystore의 SHA-256 Certificate Fingerprint
// 2026-12-08 설정. 키 로테이션 시 이 배열에 새 fingerprint 추가 (기존은 유지 — 설치본 커버).
const SHA256_FINGERPRINTS: string[] = [
  "A9:47:5C:35:9E:E6:6E:08:CA:89:9C:BF:84:D4:7F:8B:7B:6B:08:39:39:E2:73:65:4F:14:EC:8B:63:CF:DC:D8",
];

const assetlinks = [
  {
    relation: ["delegate_permission/common.handle_all_urls"],
    target: {
      namespace: "android_app",
      package_name: PACKAGE_NAME,
      sha256_cert_fingerprints: SHA256_FINGERPRINTS,
    },
  },
];

export function GET() {
  return new Response(JSON.stringify(assetlinks), {
    status: 200,
    headers: {
      "Content-Type": "application/json",
      "Cache-Control": "public, max-age=3600",
    },
  });
}
