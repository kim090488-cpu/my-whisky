import type { NextRequest } from "next/server";
import type { NextResponse } from "next/server";
import createIntlMiddleware from "next-intl/middleware";
import { routing } from "@/i18n/routing";
import { updateSession } from "@/lib/supabase/middleware";

const intlMiddleware = createIntlMiddleware(routing);

export async function proxy(request: NextRequest) {
  // 1. next-intl이 locale 결정 + 필요 시 rewrite/redirect 응답 생성
  const intlResponse = intlMiddleware(request) as NextResponse;
  // 2. Supabase 세션·CSP·last_seen_at를 그 응답 위에 얹는다
  return await updateSession(request, intlResponse);
}

export const config = {
  // UI 라우트만 매칭. api·auth 라우트 핸들러·.well-known·정적 파일은 제외.
  matcher: [
    "/((?!api|auth/callback|auth/confirm|.well-known|_next|_vercel|monitoring|opengraph-image|.*\\..*).*)",
  ],
};
