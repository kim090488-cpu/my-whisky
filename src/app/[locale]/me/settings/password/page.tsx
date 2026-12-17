import { redirect } from "next/navigation";
import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { ChangePasswordForm } from "./change-form";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "비밀번호 변경",
};

type Props = {
  searchParams: Promise<{ from?: string }>;
};

export default async function ChangePasswordPage({ searchParams }: Props) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const sp = await searchParams;
  const fromRecovery = sp.from === "recovery";

  return (
    <main className="mx-auto max-w-md px-4 py-10 sm:px-6 lg:py-14">
      <nav className="mb-6 text-xs text-muted-foreground">
        <Link href="/me" className="hover:text-foreground">
          내 프로필
        </Link>{" "}
        · 비밀번호 {fromRecovery ? "재설정" : "변경"}
      </nav>

      <h1 className="font-serif text-3xl tracking-tight">
        {fromRecovery ? "새 비밀번호 설정" : "비밀번호 변경"}
      </h1>
      <p className="mt-3 text-sm text-muted-foreground">
        {fromRecovery
          ? "새로 쓸 비밀번호를 입력해주세요. 저장되면 바로 로그인된 상태가 유지돼요."
          : "변경할 비밀번호를 두 번 입력해주세요."}
      </p>

      <div className="mt-8 rounded-xl border border-border bg-card/50 p-6 shadow-lg shadow-black/10">
        <ChangePasswordForm />
      </div>
    </main>
  );
}
