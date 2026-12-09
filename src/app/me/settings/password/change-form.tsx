"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { AlertCircle, CheckCircle2 } from "lucide-react";
import { changePassword } from "@/lib/auth/actions";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";

export function ChangePasswordForm() {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const [pending, startTransition] = useTransition();

  if (done) {
    return (
      <div className="flex flex-col items-center gap-3 rounded-md border border-border bg-card/40 p-6 text-center">
        <CheckCircle2 className="size-8 text-primary" />
        <h2 className="font-serif text-lg">변경 완료</h2>
        <p className="text-sm text-muted-foreground">
          새 비밀번호가 저장됐어요.
        </p>
        <Button onClick={() => router.push("/me")} size="sm" className="mt-2">
          내 프로필로
        </Button>
      </div>
    );
  }

  return (
    <form
      action={(fd) => {
        setError(null);
        startTransition(async () => {
          const res = await changePassword(fd);
          if (res?.error) setError(res.error);
          else if (res?.ok) setDone(true);
        });
      }}
      className="space-y-5"
    >
      <div className="space-y-2">
        <Label htmlFor="password">새 비밀번호</Label>
        <Input
          id="password"
          name="password"
          type="password"
          required
          minLength={8}
          autoComplete="new-password"
          placeholder="8자 이상"
          className="h-10"
        />
      </div>
      <div className="space-y-2">
        <Label htmlFor="password_confirm">새 비밀번호 확인</Label>
        <Input
          id="password_confirm"
          name="password_confirm"
          type="password"
          required
          minLength={8}
          autoComplete="new-password"
          placeholder="한 번 더"
          className="h-10"
        />
      </div>

      {error && (
        <div className="flex items-start gap-2 rounded-md border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive">
          <AlertCircle className="mt-0.5 size-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      <Button
        type="submit"
        disabled={pending}
        size="lg"
        className="w-full h-11"
      >
        {pending ? "저장 중…" : "비밀번호 저장"}
      </Button>
    </form>
  );
}
