import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { CuratorChat } from "./curator-chat";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "AI 큐레이터 · my-whisky",
  description: "예산·취향·용도를 알려주면 맞춤 위스키를 추천해드립니다.",
};

export default async function CuratorPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login?next=/curator");

  // 오늘 남은 큐레이터 호출 횟수 (서킷브레이커 UX 노출)
  const dayAgoIso = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
  const { count: userToday } = await supabase
    .from("curator_usage")
    .select("*", { count: "exact", head: true })
    .eq("user_id", user.id)
    .gt("created_at", dayAgoIso);
  const dailyLimit = Number(process.env.CURATOR_DAILY_USER ?? 30);
  const remaining = Math.max(0, dailyLimit - (userToday ?? 0));
  const remainingPct = (remaining / dailyLimit) * 100;

  return (
    <main className="mx-auto flex h-[calc(100vh-56px)] max-w-3xl flex-col px-4 sm:px-6">
      <header className="border-b border-border/60 py-4">
        <div className="flex items-baseline justify-between gap-3">
          <h1 className="font-serif text-2xl tracking-tight">AI 큐레이터</h1>
          <span
            className={
              "shrink-0 rounded-full border px-2.5 py-0.5 text-[11px] tabular-nums " +
              (remainingPct <= 20
                ? "border-rose-700/50 bg-rose-900/15 text-rose-300"
                : remainingPct <= 50
                ? "border-amber-700/50 bg-amber-900/15 text-amber-200"
                : "border-neutral-700 bg-neutral-900/40 text-neutral-400")
            }
            title={`오늘 하루 ${dailyLimit}건 중 ${dailyLimit - remaining}건 사용`}
          >
            오늘 남은 {remaining}/{dailyLimit}
          </span>
        </div>
        <p className="mt-0.5 text-xs text-muted-foreground">
          예산·취향·용도를 알려주면 카탈로그에서 맞춤 추천을 도와드려요.
        </p>
      </header>
      <CuratorChat userId={user.id} />
    </main>
  );
}
