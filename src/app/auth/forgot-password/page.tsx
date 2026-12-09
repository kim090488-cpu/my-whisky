import Link from "next/link";
import { ForgotPasswordForm } from "./forgot-form";

export default function ForgotPasswordPage() {
  return (
    <main className="mx-auto flex max-w-md flex-col items-stretch px-4 py-20 sm:py-28">
      <div className="text-center">
        <h1 className="font-serif text-4xl tracking-tight">비밀번호 찾기</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          가입 이메일로 재설정 링크를 보내드려요.
        </p>
      </div>

      <div className="mt-10 rounded-xl border border-border bg-card/50 p-7 shadow-lg shadow-black/10">
        <ForgotPasswordForm />
      </div>

      <p className="mt-6 text-center text-sm text-muted-foreground">
        <Link href="/login" className="font-medium text-primary transition-opacity hover:opacity-80">
          로그인으로 돌아가기
        </Link>
      </p>
    </main>
  );
}
