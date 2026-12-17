import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import type { Database } from "@/types/database";
import { routing } from "@/i18n/routing";

const PUBLIC_PATHS = ["/", "/login", "/signup", "/api", "/auth", "/whiskies", "/distilleries", "/tastings", "/ranking", "/picks", "/posts", "/profile", "/community", "/privacy", "/terms", "/about", "/help", "/changelog", "/blog", "/account/delete", "/.well-known", "/sitemap.xml", "/robots.txt", "/opengraph-image", "/monitoring", "/naver5d0e115dc9cd7375c509d1c4290f2e7a.html"];

const isDev = process.env.NODE_ENV !== "production";

function buildCsp(nonce: string): string {
  const supabaseConnect = ["https://*.supabase.co", "wss://*.supabase.co"].join(" ");
  return [
    "default-src 'self'",
    // 'self' + nonce 병기 — Next.js 정적 chunk와 nonce된 인라인 스크립트만 허용.
    // dev에서는 Turbopack HMR을 위해 'unsafe-eval' 추가.
    `script-src 'self' 'nonce-${nonce}'${isDev ? " 'unsafe-eval'" : ""}`,
    // style-src: <style> 태그와 <link stylesheet>은 self+nonce만 허용.
    // style-src-attr: React에서 흔한 인라인 style="..." 속성(progress bar width 등)은 별도 허용.
    // 'unsafe-inline'을 style-src 전체에 주지 않고 attr에만 제한해 XSS <style> 주입은 여전히 차단.
    `style-src 'self' 'nonce-${nonce}'`,
    "style-src-attr 'unsafe-inline'",
    "img-src 'self' data: blob: https:",
    "font-src 'self' data:",
    `connect-src 'self' ${supabaseConnect}`,
    "frame-ancestors 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "object-src 'none'",
    "upgrade-insecure-requests",
  ].join("; ");
}

// `/en/login` → `/login` 처럼 locale prefix를 벗겨 PUBLIC_PATHS 검사에 쓴다.
function stripLocale(pathname: string): string {
  for (const locale of routing.locales) {
    if (pathname === `/${locale}`) return "/";
    if (pathname.startsWith(`/${locale}/`)) return pathname.slice(locale.length + 1);
  }
  return pathname;
}

export async function updateSession(request: NextRequest, intlResponse: NextResponse) {
  // intlResponse는 next-intl이 결정한 로케일 rewrite/redirect가 들어있다.
  // location 헤더가 있으면 리다이렉트이므로 CSP만 붙여서 그대로 반환.
  if (intlResponse.headers.get("location")) {
    const nonce = crypto.randomUUID().replace(/-/g, "");
    intlResponse.headers.set("Content-Security-Policy", buildCsp(nonce));
    return intlResponse;
  }

  // Per-request nonce — Next.js가 x-nonce 헤더를 감지하면 자동으로 서버 컴포넌트에서 생성한
  // 인라인 <script>에 nonce 속성을 붙여준다.
  const nonce = crypto.randomUUID().replace(/-/g, "");

  const requestHeaders = new Headers(request.headers);
  requestHeaders.set("x-nonce", nonce);
  // next-intl이 요청에 심어둔 헤더(x-next-intl-locale 등)는 그대로 유지.
  intlResponse.headers.forEach((value, key) => {
    if (key.toLowerCase().startsWith("x-middleware-")) {
      requestHeaders.set(key, value);
    }
  });

  let response = NextResponse.next({ request: { headers: requestHeaders } });
  // intl이 설정한 x-middleware-rewrite 등 헤더 복사
  intlResponse.headers.forEach((value, key) => {
    if (
      key.toLowerCase().startsWith("x-middleware-") ||
      key.toLowerCase() === "link"
    ) {
      response.headers.set(key, value);
    }
  });
  response.headers.set("Content-Security-Policy", buildCsp(nonce));

  const supabase = createServerClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
          const nextResponse = NextResponse.next({ request: { headers: requestHeaders } });
          intlResponse.headers.forEach((value, key) => {
            if (
              key.toLowerCase().startsWith("x-middleware-") ||
              key.toLowerCase() === "link"
            ) {
              nextResponse.headers.set(key, value);
            }
          });
          nextResponse.headers.set("Content-Security-Policy", buildCsp(nonce));
          cookiesToSet.forEach(({ name, value, options }) =>
            nextResponse.cookies.set(name, value, options),
          );
          response = nextResponse;
        },
      },
    },
  );

  const {
    data: { user },
  } = await supabase.auth.getUser();

  const { pathname } = request.nextUrl;
  const normalizedPath = stripLocale(pathname);
  const isPublic = PUBLIC_PATHS.some(
    (p) => normalizedPath === p || normalizedPath.startsWith(`${p}/`),
  );

  if (!user && !isPublic) {
    const url = request.nextUrl.clone();
    url.pathname = "/login";
    const redirect = NextResponse.redirect(url);
    redirect.headers.set("Content-Security-Policy", buildCsp(nonce));
    return redirect;
  }

  // last_seen_at 10분 TTL 업데이트 (DAU 집계용).
  // 모든 요청마다 UPDATE 안 함: null이거나 10분 이상 지난 경우만.
  // 정적 자산·API는 스킵해 부하 최소화.
  if (user && !pathname.startsWith("/_next") && !pathname.startsWith("/api")) {
    const tenMinAgo = new Date(Date.now() - 10 * 60 * 1000).toISOString();
    void supabase
      .from("profiles")
      .update({ last_seen_at: new Date().toISOString() })
      .eq("id", user.id)
      .or(`last_seen_at.is.null,last_seen_at.lt.${tenMinAgo}`);
  }

  return response;
}
