import Link from "next/link";
import { AlertCircle } from "lucide-react";
import { LoginForm } from "./login-form";
import { OAuthButtons } from "./oauth-buttons";

type Props = {
  searchParams: Promise<{ error?: string }>;
};

function translateUrlError(raw: string): string {
  const s = raw.toLowerCase();
  if (s === "verify_bad_request") return "메일 링크가 잘못되었거나 만료됐어요. 새로 요청해주세요.";
  if (s === "oauth_no_code") return "소셜 로그인 응답이 누락됐어요. 다시 시도해주세요.";
  if (s.includes("otp") && s.includes("expired")) return "메일 링크가 만료됐어요. 새로 요청해주세요.";
  if (s.includes("invalid") && s.includes("token")) return "메일 링크가 유효하지 않아요. 새로 요청해주세요.";
  if (s.includes("access_denied")) return "링크 인증이 거부됐어요. 다시 시도해주세요.";
  return raw;
}

export default async function LoginPage({ searchParams }: Props) {
  const sp = await searchParams;
  const errorMsg = sp.error ? translateUrlError(sp.error) : null;

  return (
    <main className="mx-auto flex max-w-md flex-col items-stretch px-4 py-20 sm:py-28">
      <div className="text-center">
        <h1 className="font-serif text-4xl tracking-tight">다시 오셨네요</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          이메일과 비밀번호로 로그인하세요.
        </p>
      </div>

      <div className="mt-10 rounded-xl border border-border bg-card/50 p-7 shadow-lg shadow-black/10">
        {errorMsg && (
          <div className="mb-5 flex items-start gap-2 rounded-md border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive">
            <AlertCircle className="mt-0.5 size-4 shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}
        <OAuthButtons />
        <div className="my-6 flex items-center gap-3">
          <div className="h-px flex-1 bg-border" />
          <span className="text-xs text-muted-foreground">또는</span>
          <div className="h-px flex-1 bg-border" />
        </div>
        <LoginForm />
      </div>

      <p className="mt-6 text-center text-sm text-muted-foreground">
        계정이 없나요?{" "}
        <Link href="/signup" className="font-medium text-primary transition-opacity hover:opacity-80">
          가입하기
        </Link>
      </p>
    </main>
  );
}
