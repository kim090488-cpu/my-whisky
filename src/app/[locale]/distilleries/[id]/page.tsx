import Link from "next/link";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { GlassWater } from "lucide-react";
import { getTranslations, getLocale } from "next-intl/server";
import { createClient } from "@/lib/supabase/server";
import { COUNTRY_FLAG, COUNTRY_LABEL, CASK_LABEL, formatAge, formatAbv, formatKrwShort } from "@/lib/format";
import { bottlingImageUrl, tastingPhotoUrl } from "@/lib/uploads/storage";
import { AuctionStatsCard } from "./_auction-stats-card";

export const dynamic = "force-dynamic";

type Params = Promise<{ locale: string; id: string }>;

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { locale, id } = await params;
  const t = await getTranslations({ locale, namespace: "distillery.detail" });
  const supabase = await createClient();

  const [distilleryRes, bottlingCountRes] = await Promise.all([
    supabase
      .from("distilleries")
      .select("name, name_kr, country, region, founded_year, status")
      .eq("id", id)
      .maybeSingle(),
    supabase
      .from("bottlings")
      .select("id", { count: "exact", head: true })
      .eq("distillery_id", id),
  ]);

  const d = distilleryRes.data;
  if (!d) return { title: t("notFoundTitle") };

  const displayName = d.name_kr ?? d.name;
  const countryLabel = COUNTRY_LABEL[d.country as keyof typeof COUNTRY_LABEL] ?? d.country;
  const bottlingCount = bottlingCountRes.count ?? 0;

  const titleParts: string[] = [displayName];
  if (d.name_kr && d.name_kr !== d.name) titleParts.push(d.name);
  if (bottlingCount > 0) titleParts.push(t("metaTitleBottlings", { count: bottlingCount }));
  const title = titleParts.join(" · ");

  const descParts: string[] = [];
  const locationParts = [countryLabel, d.region].filter(Boolean);
  if (locationParts.length > 0) {
    descParts.push(t("metaDescWithLocation", { name: displayName, location: locationParts.join(" ") }));
  } else {
    descParts.push(t("metaDescNoLocation", { name: displayName }));
  }

  if (d.founded_year) descParts.push(t("metaFounded", { year: d.founded_year }));
  if (d.status && d.status !== "active") {
    descParts.push(d.status === "closed" ? t("metaStatusClosed") : d.status === "silent" ? t("metaStatusSilent") : d.status);
  }
  if (bottlingCount > 0) descParts.push(t("metaBottlingsSummary", { count: bottlingCount }));
  else descParts.push(t("metaEmpty"));

  const description = descParts.join(" · ");
  const canonicalUrl = `https://dswhiskey.com/distilleries/${id}`;

  return {
    title,
    description,
    alternates: { canonical: canonicalUrl },
    openGraph: {
      type: "article",
      locale: locale === "en" ? "en_US" : locale === "ja" ? "ja_JP" : "ko_KR",
      siteName: "ds.whiskey",
      title: `${displayName} | ds.whiskey`,
      description,
      url: canonicalUrl,
    },
    twitter: {
      card: "summary_large_image",
      title: `${displayName} | ds.whiskey`,
      description,
    },
  };
}

export default async function DistilleryDetailPage({ params }: { params: Params }) {
  const { id } = await params;
  const t = await getTranslations("distillery.detail");
  const tCountry = await getTranslations("labels.country");
  const tCask = await getTranslations("labels.cask");
  const locale = await getLocale();
  const supabase = await createClient();

  const { data: d } = await supabase
    .from("distilleries")
    .select("*")
    .eq("id", id)
    .maybeSingle();

  if (!d) notFound();

  const [bottlingsRes, auctionRes] = await Promise.all([
    supabase
      .from("bottling_card_stats")
      .select(
        "id, name, name_kr, age_years, abv, cask_type, label_image_url, avg_score, tasting_count, buy_again_pct, avg_value_for_money",
      )
      .eq("distillery_id", id)
      .order("age_years", { ascending: true, nullsFirst: false })
      .order("name"),
    supabase
      .from("distillery_auction_stats")
      .select("dt, winning_bid_mean, winning_bid_min, winning_bid_max, lots_count")
      .eq("distillery_id", id)
      .eq("source", "whiskyhunter")
      .order("dt", { ascending: false })
      .limit(12),
  ]);
  const bottlings = bottlingsRes.data;
  const auctionStats = auctionRes.data ?? [];

  // 각 보틀링의 중간가 (KRW) · 최근 공개 노트 발췌·사진 — bulk fetch
  const bottlingIds = (bottlings ?? []).map((b) => b.id).filter((x): x is string => typeof x === "string");
  const priceMap = new Map<string, number | null>();
  const noteMap = new Map<string, { excerpt: string | null; photos: string[] }>();
  if (bottlingIds.length > 0) {
    const [priceRes, noteRes] = await Promise.all([
      supabase
        .from("bottling_verdict_stats")
        .select("bottling_id, median_price_krw")
        .in("bottling_id", bottlingIds),
      // 최근 공개 노트 — 보틀링당 평균 4개까지 (JS에서 bottling별 필터)
      supabase
        .from("tastings")
        .select("bottling_id, notes, photos, tasted_at")
        .in("bottling_id", bottlingIds)
        .eq("visibility", "public")
        .order("tasted_at", { ascending: false })
        .limit(Math.min(80, bottlingIds.length * 4)),
    ]);
    (priceRes.data ?? []).forEach((row) => {
      if (row.bottling_id) priceMap.set(row.bottling_id, row.median_price_krw);
    });
    for (const n of noteRes.data ?? []) {
      if (!n.bottling_id) continue;
      const prev = noteMap.get(n.bottling_id) ?? { excerpt: null, photos: [] };
      if (!prev.excerpt && n.notes) {
        const firstLine = n.notes.trim().split("\n")[0] ?? "";
        if (firstLine.length > 0) {
          prev.excerpt = firstLine.length > 70 ? firstLine.slice(0, 68) + "…" : firstLine;
        }
      }
      if (n.photos && n.photos.length > 0 && prev.photos.length < 3) {
        for (const p of n.photos) {
          if (prev.photos.length >= 3) break;
          prev.photos.push(p);
        }
      }
      noteMap.set(n.bottling_id, prev);
    }
  }

  // ─── schema.org JSON-LD ───
  const distilleryDisplayName = d.name_kr ?? d.name;
  const countryLabelForLd = COUNTRY_LABEL[d.country as keyof typeof COUNTRY_LABEL] ?? d.country;

  const organizationLd: Record<string, unknown> = {
    "@context": "https://schema.org",
    "@type": "Organization",
    name: d.name,
    ...(d.name_kr && d.name_kr !== d.name && { alternateName: d.name_kr }),
    url: `https://dswhiskey.com/distilleries/${id}`,
    ...(d.founded_year && { foundingDate: String(d.founded_year) }),
    ...(d.country && {
      address: {
        "@type": "PostalAddress",
        addressCountry: countryLabelForLd,
        ...(d.region && { addressRegion: d.region }),
      },
    }),
  };

  const breadcrumbLd = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: t("home"), item: "https://dswhiskey.com/" },
      { "@type": "ListItem", position: 2, name: t("distilleries"), item: "https://dswhiskey.com/distilleries" },
      { "@type": "ListItem", position: 3, name: distilleryDisplayName },
    ],
  };

  return (
    <main className="mx-auto max-w-3xl px-4 py-8">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(organizationLd) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbLd) }}
      />
      <Link href="/distilleries" className="text-sm text-neutral-500 hover:text-neutral-300">
        {t("backToList")}
      </Link>

      <div className="mt-3 flex items-baseline gap-2 text-sm text-neutral-400">
        <span>{COUNTRY_FLAG[d.country]}</span>
        <span>{tCountry(d.country)}</span>
        {d.region && (
          <>
            <span>·</span>
            <span>{d.region}</span>
          </>
        )}
      </div>

      <div className="mt-1 flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-3xl font-semibold tracking-tight">{d.name_kr ?? d.name}</h1>
          {d.name_kr && (
            <p className="text-sm text-neutral-500">{d.name}</p>
          )}
        </div>
        <Link
          href={`/contribute/distillery/${d.id}/edit`}
          className="shrink-0 rounded-md border border-neutral-800 px-3 py-1.5 text-xs text-neutral-300 hover:border-amber-700/60 hover:text-amber-200"
        >
          {t("edit")}
        </Link>
      </div>

      <dl className="mt-6 grid grid-cols-3 gap-x-4 gap-y-3 text-sm">
        <div>
          <dt className="text-xs uppercase tracking-wide text-neutral-500">{t("founded")}</dt>
          <dd className="mt-0.5">{d.founded_year ?? "—"}</dd>
        </div>
        <div>
          <dt className="text-xs uppercase tracking-wide text-neutral-500">{t("status")}</dt>
          <dd className="mt-0.5">
            {d.status === "active"
              ? t("statusActive")
              : d.status === "silent"
                ? t("statusSilent")
                : d.status === "closed"
                  ? t("statusClosed")
                  : d.status}
            {d.closed_year && ` (${d.closed_year})`}
          </dd>
        </div>
        {d.website && (
          <div>
            <dt className="text-xs uppercase tracking-wide text-neutral-500">{t("website")}</dt>
            <dd className="mt-0.5">
              <a href={d.website} target="_blank" rel="noopener" className="text-amber-300 hover:underline">
                ↗
              </a>
            </dd>
          </div>
        )}
      </dl>

      {d.description && (
        <p className="mt-6 whitespace-pre-wrap text-sm text-neutral-300">{d.description}</p>
      )}

      {auctionStats.length > 0 && (
        <AuctionStatsCard stats={auctionStats} whiskyhunterSlug={d.whiskyhunter_slug} />
      )}

      <section className="mt-10 border-t border-neutral-900 pt-6">
        <div className="mb-4 flex items-baseline justify-between gap-3">
          <h2 className="text-lg font-semibold">
            {t("bottlings")} <span className="text-sm text-neutral-500">({bottlings?.length ?? 0})</span>
          </h2>
          <Link
            href={`/contribute/bottling/new?distillery_id=${d.id}`}
            className="text-sm text-amber-300 hover:underline"
          >
            {t("addBottlingHere")}
          </Link>
        </div>
        {bottlings && bottlings.length > 0 ? (
          <ul className="space-y-2">
            {bottlings.map((b) => {
              const imgUrl = bottlingImageUrl(b.label_image_url);
              const medianKrw = b.id ? priceMap.get(b.id) : null;
              const note = b.id ? noteMap.get(b.id) : undefined;
              const metaParts = [
                b.cask_type && b.cask_type !== "unknown" ? tCask(b.cask_type) : null,
                b.abv != null ? formatAbv(b.abv) : null,
                b.age_years != null ? formatAge(b.age_years, locale) : null,
              ].filter(Boolean);
              const signalParts: string[] = [];
              if (b.buy_again_pct != null) signalParts.push(t("buyAgainPct", { pct: b.buy_again_pct }));
              if (b.avg_value_for_money != null) signalParts.push(t("valueForMoney", { value: b.avg_value_for_money.toFixed(1) }));
              return (
                <li key={b.id}>
                  <Link
                    href={`/whiskies/${b.id}`}
                    className="flex items-start gap-3 rounded-lg border border-border bg-card/40 p-3 transition-colors hover:border-border hover:bg-card"
                  >
                    <div className="relative flex size-16 shrink-0 items-center justify-center overflow-hidden rounded-md bg-gradient-to-br from-amber-900/15 via-accent/30 to-background">
                      {imgUrl ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={imgUrl}
                          alt={b.name ?? ""}
                          className="h-full w-full object-contain"
                        />
                      ) : (
                        <GlassWater className="size-6 text-amber-200/40" strokeWidth={1.2} />
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      {metaParts.length > 0 && (
                        <div className="truncate text-[11px] text-muted-foreground">
                          {metaParts.join(" · ")}
                        </div>
                      )}
                      <div className="mt-0.5 line-clamp-2 text-sm font-medium leading-snug">
                        {b.name_kr ?? b.name}
                      </div>
                      <div className="mt-1 flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-[11px] text-muted-foreground">
                        {b.avg_score != null ? (
                          <span>
                            <span className="font-serif text-primary">{b.avg_score}</span>
                            <span className="ml-0.5">({b.tasting_count ?? 0})</span>
                          </span>
                        ) : (
                          <span className="text-muted-foreground/60">{t("noNotes")}</span>
                        )}
                        {signalParts.map((s) => (
                          <span key={s}>{s}</span>
                        ))}
                      </div>
                      {note?.excerpt && (
                        <div className="mt-1.5 line-clamp-1 text-[11px] italic text-muted-foreground/90">
                          &ldquo;{note.excerpt}&rdquo;
                        </div>
                      )}
                      {note && note.photos.length > 0 && (
                        <div className="mt-1.5 flex gap-1">
                          {note.photos.map((p, i) => {
                            const url = tastingPhotoUrl(p);
                            if (!url) return null;
                            return (
                              // eslint-disable-next-line @next/next/no-img-element
                              <img
                                key={i}
                                src={url}
                                alt=""
                                className="size-9 rounded border border-border object-cover"
                              />
                            );
                          })}
                        </div>
                      )}
                    </div>
                    <div className="shrink-0 text-right">
                      {medianKrw != null ? (
                        <>
                          <div className="font-medium tabular-nums">{formatKrwShort(medianKrw, locale)}</div>
                          <div className="text-[10px] text-muted-foreground">{t("medianPrice")}</div>
                        </>
                      ) : (
                        <div className="text-[10px] text-muted-foreground/60">{t("priceUnregistered")}</div>
                      )}
                    </div>
                  </Link>
                </li>
              );
            })}
          </ul>
        ) : (
          <p className="text-sm text-neutral-500">{t("noBottlings")}</p>
        )}
      </section>
    </main>
  );
}
