"use client";

import { useEffect, useState } from "react";
import { Copy, Check, Share2, Gift } from "lucide-react";

type Props = {
  code: string;
  referredCount: number;
};

export function ReferralCard({ code, referredCount }: Props) {
  const link = `https://dswhiskey.com/signup?ref=${code}`;
  const [copied, setCopied] = useState(false);
  const [hasNativeShare, setHasNativeShare] = useState(false);

  useEffect(() => {
    setHasNativeShare(
      typeof navigator !== "undefined" && typeof navigator.share === "function",
    );
  }, []);

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(link);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      window.prompt("링크 복사:", link);
    }
  }

  async function share() {
    if (!hasNativeShare) return copyLink();
    try {
      await navigator.share({
        title: "ds.whiskey 초대",
        text: "ds.whiskey에서 위스키 테이스팅 노트 같이 쓰자",
        url: link,
      });
    } catch (err) {
      if (err instanceof Error && err.name !== "AbortError") {
        await copyLink();
      }
    }
  }

  return (
    <section className="mt-10 rounded-xl border border-amber-400/30 bg-amber-400/5 p-5">
      <header className="flex items-center gap-2">
        <Gift className="size-4 text-amber-300" />
        <h2 className="text-sm font-semibold text-amber-200">친구 초대</h2>
      </header>

      <p className="mt-2 text-xs leading-5 text-muted-foreground">
        아래 코드/링크를 공유하면 친구가 가입할 때 추천인으로 기록돼요.
      </p>

      <div className="mt-4 flex items-center gap-3">
        <div className="flex-1 rounded-md border border-border bg-background/60 px-4 py-3">
          <div className="text-[10px] uppercase tracking-wider text-muted-foreground">
            내 코드
          </div>
          <div className="mt-0.5 font-mono text-xl font-semibold tracking-widest text-foreground">
            {code}
          </div>
        </div>
        <div className="text-right">
          <div className="text-[10px] uppercase tracking-wider text-muted-foreground">
            추천 가입
          </div>
          <div className="mt-0.5 font-serif text-2xl text-amber-300">
            {referredCount}
            <span className="ml-1 text-sm text-muted-foreground">명</span>
          </div>
        </div>
      </div>

      <div className="mt-4 flex items-center gap-2">
        <button
          type="button"
          onClick={copyLink}
          className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-md border border-border bg-background/60 px-3 py-2 text-xs text-muted-foreground transition-colors hover:border-foreground/40 hover:text-foreground"
        >
          {copied ? <Check className="size-3.5 text-amber-300" /> : <Copy className="size-3.5" />}
          <span>{copied ? "복사됨" : "링크 복사"}</span>
        </button>
        <button
          type="button"
          onClick={share}
          className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-md bg-amber-400 px-3 py-2 text-xs font-medium text-neutral-950 transition-colors hover:bg-amber-300"
        >
          <Share2 className="size-3.5" />
          <span>{hasNativeShare ? "공유하기" : "링크 공유"}</span>
        </button>
      </div>

      <p className="mt-3 text-[11px] leading-5 text-muted-foreground">
        링크 미리보기: <span className="break-all">{link}</span>
      </p>
    </section>
  );
}
