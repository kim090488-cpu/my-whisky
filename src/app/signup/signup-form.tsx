"use client";

import { useState, useTransition } from "react";
import { AlertCircle, MailCheck } from "lucide-react";
import { signUp } from "@/lib/auth/actions";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";

export function SignupForm() {
  const [error, setError] = useState<string | null>(null);
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  if (sentTo) {
    return (
      <div className="flex flex-col items-center gap-3 rounded-md border border-border bg-card/40 p-6 text-center">
        <MailCheck className="size-8 text-primary" />
        <h2 className="font-serif text-lg">확인 메일을 보냈어요</h2>
        <p className="text-sm text-muted-foreground">
          <span className="font-medium text-foreground">{sentTo}</span>로 보낸 메일의
          <br />
          인증 링크를 눌러주세요.
        </p>
        <p className="mt-1 text-xs text-muted-foreground">
          메일이 안 보이면 스팸함도 확인해주세요.
        </p>
      </div>
    );
  }

  return (
    <form
      action={(fd) => {
        setError(null);
        startTransition(async () => {
          const res = await signUp(fd);
          if (res?.error) setError(res.error);
          else if (res?.pending) setSentTo(res.email);
        });
      }}
      className="space-y-5"
    >
      <div className="space-y-2">
        <Label htmlFor="email">이메일</Label>
        <Input
          id="email"
          name="email"
          type="email"
          required
          autoComplete="email"
          placeholder="you@example.com"
          className="h-10"
        />
      </div>
      <div className="space-y-2">
        <Label htmlFor="password">비밀번호</Label>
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
        <p className="text-xs text-muted-foreground">
          최소 8자 · 안전한 조합을 권장합니다.
        </p>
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
        {pending ? "가입 중…" : "가입하기"}
      </Button>
    </form>
  );
}
