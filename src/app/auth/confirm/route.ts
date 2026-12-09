import { NextResponse } from "next/server";
import type { EmailOtpType } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/server";

const ALLOWED_TYPES: EmailOtpType[] = [
  "signup",
  "invite",
  "magiclink",
  "recovery",
  "email_change",
  "email",
];

export async function GET(request: Request) {
  const url = new URL(request.url);
  const tokenHash = url.searchParams.get("token_hash");
  const typeParam = url.searchParams.get("type") as EmailOtpType | null;
  const nextParam = url.searchParams.get("next") ?? "/me";
  // 오픈 리다이렉트 방어: 상대경로만 허용
  const safeNext = /^\/[^/\\]/.test(nextParam) ? nextParam : "/me";

  if (!tokenHash || !typeParam || !ALLOWED_TYPES.includes(typeParam)) {
    return NextResponse.redirect(new URL("/login?error=verify_bad_request", url.origin));
  }

  const supabase = await createClient();
  const { error } = await supabase.auth.verifyOtp({ token_hash: tokenHash, type: typeParam });

  if (error) {
    return NextResponse.redirect(
      new URL(`/login?error=${encodeURIComponent(error.message)}`, url.origin),
    );
  }

  // recovery는 비밀번호 재설정 화면으로
  if (typeParam === "recovery") {
    return NextResponse.redirect(new URL("/me/settings/password?from=recovery", url.origin));
  }

  return NextResponse.redirect(new URL(safeNext, url.origin));
}
