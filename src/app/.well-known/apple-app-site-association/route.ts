// Apple App Site Association (Universal Links)
// https://developer.apple.com/documentation/xcode/supporting-associated-domains
//
// 확장자 없는 경로이므로 Next.js route handler로 serving + Content-Type 수동 지정.
// Apple이 반드시 `application/json`으로 요구.

export const dynamic = "force-static";
export const revalidate = 3600;

const APPLE_TEAM_ID = "4MWK4CA6JP";
const BUNDLE_ID = "com.mywhisky.app";

const aasa = {
  applinks: {
    apps: [],
    details: [
      {
        appIDs: [`${APPLE_TEAM_ID}.${BUNDLE_ID}`],
        // 앱이 처리할 경로 (공유 가능한 content만)
        paths: [
          "/tastings/*",
          "/whiskies/*",
          "/posts/*",
          "/profile/*",
          "/distilleries/*",
          "/community/*",
          // 제외: new/edit/admin/settings/login 등은 브라우저로 폴백
          "NOT /tastings/new",
          "NOT /tastings/*/edit",
          "NOT /whiskies/new",
          "NOT /whiskies/*/edit",
          "NOT /posts/new",
          "NOT /community/new",
          "NOT /distilleries/new",
          "NOT /distilleries/*/edit",
        ],
      },
    ],
  },
  // webcredentials도 추가 가능 (Shared Web Credentials, 비번 자동채움)
  webcredentials: {
    apps: [`${APPLE_TEAM_ID}.${BUNDLE_ID}`],
  },
};

export function GET() {
  return new Response(JSON.stringify(aasa), {
    status: 200,
    headers: {
      "Content-Type": "application/json",
      "Cache-Control": "public, max-age=3600",
    },
  });
}
