import { redirect } from "next/navigation";
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { createClient } from "@/lib/supabase/server";
import { CuratorChat } from "./curator-chat";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "curator" });
  return {
    title: t("metaTitle"),
    description: t("metaDesc"),
  };
}

export default async function CuratorPage() {
  const t = await getTranslations("curator");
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
          <h1 className="font-serif text-2xl tracking-tight">{t("heading")}</h1>
          <span
            className={
              "shrink-0 rounded-full border px-2.5 py-0.5 text-[11px] tabular-nums " +
              (remainingPct <= 20
                ? "border-rose-700/50 bg-rose-900/15 text-rose-300"
                : remainingPct <= 50
                ? "border-amber-700/50 bg-amber-900/15 text-amber-200"
                : "border-neutral-700 bg-neutral-900/40 text-neutral-400")
            }
            title={t("remainingTitle", { total: dailyLimit, used: dailyLimit - remaining })}
          >
            {t("remaining", { remaining, total: dailyLimit })}
          </span>
        </div>
        <p className="mt-0.5 text-xs text-muted-foreground">
          {t("subheading")}
        </p>
      </header>
      <CuratorChat userId={user.id} />
    </main>
  );
}
