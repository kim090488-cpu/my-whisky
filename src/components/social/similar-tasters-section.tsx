import { getTranslations } from "next-intl/server";
import Link from "next/link";
import { Avatar } from "@/components/avatar";
import type { SimilarTaster } from "@/lib/social/similar-tasters";

export async function SimilarTastersSection({ tasters }: { tasters: SimilarTaster[] }) {
  const t = await getTranslations("components.similarTasters");
  if (tasters.length === 0) return null;
  return (
    <section className="rounded-2xl border border-border bg-card/40 p-4 sm:p-5">
      <div className="mb-3">
        <h3 className="font-serif text-lg tracking-tight">{t("heading")}</h3>
        <p className="mt-0.5 text-xs text-muted-foreground">{t("subtitle")}</p>
      </div>
      <ul className="grid gap-2 sm:grid-cols-3">
        {tasters.map((taster) => {
          const name = taster.displayName || taster.username;
          return (
            <li key={taster.userId}>
              <Link
                href={`/tastings/${taster.tastingId}`}
                className="group flex items-center gap-3 rounded-lg border border-border/60 bg-background/40 p-3 transition-colors hover:border-foreground/30 hover:bg-card"
              >
                <Avatar name={name} avatarUrl={taster.avatarUrl} size={40} />
                <div className="min-w-0 flex-1">
                  <div className="truncate text-sm font-medium">{name}</div>
                  <div className="mt-0.5 truncate text-[10px] text-muted-foreground">
                    {t("commonCount", { count: taster.commonBottlingCount })}
                  </div>
                </div>
                <div className="shrink-0 rounded-md bg-amber-500/10 px-1.5 py-0.5 text-xs font-medium tabular-nums text-amber-300">
                  {taster.tastingScore}
                </div>
              </Link>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
