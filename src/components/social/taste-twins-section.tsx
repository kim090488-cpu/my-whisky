import { getTranslations } from "next-intl/server";
import Link from "next/link";
import { Avatar } from "@/components/avatar";
import type { TasteTwin } from "@/lib/social/taste-twins";

export async function TasteTwinsSection({
  twins,
  ownerName,
  isSelf,
}: {
  twins: TasteTwin[];
  ownerName: string;
  isSelf: boolean;
}) {
  const t = await getTranslations("components.tasteTwins");
  if (twins.length === 0) return null;
  const heading = isSelf
    ? t("headingSelf")
    : t("headingOther", { name: ownerName });
  return (
    <section className="mt-10">
      <div className="mb-4">
        <h2 className="text-[11px] font-medium uppercase tracking-[0.16em] text-muted-foreground">
          {heading}
        </h2>
        <p className="mt-1 text-xs text-muted-foreground/80">{t("subtitle")}</p>
      </div>
      <ul className="grid gap-2 sm:grid-cols-3">
        {twins.map((tw) => {
          const name = tw.displayName || tw.username;
          return (
            <li key={tw.userId}>
              <Link
                href={`/profile/${tw.username}`}
                className="group flex flex-col gap-2 rounded-xl border border-border bg-card/40 p-3 transition-colors hover:border-foreground/30 hover:bg-card"
              >
                <div className="flex items-center gap-3">
                  <Avatar name={name} avatarUrl={tw.avatarUrl} size={40} />
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-sm font-medium">{name}</div>
                    <div className="mt-0.5 truncate text-[10px] text-muted-foreground">
                      @{tw.username}
                    </div>
                  </div>
                  <div className="shrink-0 rounded-full border border-emerald-400/40 bg-emerald-400/10 px-2 py-0.5 text-[10px] text-emerald-300">
                    {t("commonCount", { count: tw.commonBottlingCount })}
                  </div>
                </div>
                {tw.previewBottlings.length > 0 && (
                  <div className="border-t border-border/60 pt-2 text-[11px] text-muted-foreground/90">
                    <span className="text-muted-foreground/70">{t("sharedPrefix")}</span>
                    {tw.previewBottlings
                      .map((b) => b.nameKr || b.name)
                      .join(" · ")}
                    {tw.commonBottlingCount > tw.previewBottlings.length && (
                      <span className="text-muted-foreground/60">
                        {t("andMore", { count: tw.commonBottlingCount - tw.previewBottlings.length })}
                      </span>
                    )}
                  </div>
                )}
              </Link>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
