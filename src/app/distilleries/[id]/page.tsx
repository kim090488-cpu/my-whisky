import Link from "next/link";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { COUNTRY_FLAG, COUNTRY_LABEL, CASK_LABEL, formatAge, formatAbv } from "@/lib/format";
import { AuctionStatsCard } from "./_auction-stats-card";

export const dynamic = "force-dynamic";

type Params = Promise<{ id: string }>;

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { id } = await params;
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
  if (!d) return { title: "증류소를 찾을 수 없어요" };

  const displayName = d.name_kr ?? d.name;
  const countryLabel = COUNTRY_LABEL[d.country as keyof typeof COUNTRY_LABEL] ?? d.country;
  const bottlingCount = bottlingCountRes.count ?? 0;

  // Title: "맥캘란 Macallan · 스코틀랜드 스페이사이드 · 보틀링 N개"
  const titleParts: string[] = [displayName];
  if (d.name_kr && d.name_kr !== d.name) titleParts.push(d.name);
  if (bottlingCount > 0) titleParts.push(`보틀링 ${bottlingCount}개`);
  const title = titleParts.join(" · ");

  // Description
  const descParts: string[] = [];
  const locationParts = [countryLabel, d.region].filter(Boolean);
  if (locationParts.length > 0) descParts.push(`${displayName} 증류소 (${locationParts.join(" ")})`);
  else descParts.push(`${displayName} 증류소`);

  if (d.founded_year) descParts.push(`${d.founded_year}년 설립`);
  if (d.status && d.status !== "active") {
    descParts.push(d.status === "closed" ? "폐쇄" : d.status === "silent" ? "침묵" : d.status);
  }
  if (bottlingCount > 0) descParts.push(`${bottlingCount}개의 보틀링과 사용자 테이스팅 노트`);
  else descParts.push("ds.whiskey에서 테이스팅 노트를 기록해보세요");

  const description = descParts.join(" · ");
  const canonicalUrl = `https://dswhiskey.com/distilleries/${id}`;

  return {
    title,
    description,
    alternates: { canonical: canonicalUrl },
    openGraph: {
      type: "article",
      locale: "ko_KR",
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
  const supabase = await createClient();

  const { data: d } = await supabase
    .from("distilleries")
    .select("*")
    .eq("id", id)
    .maybeSingle();

  if (!d) notFound();

  const [bottlingsRes, auctionRes] = await Promise.all([
    supabase
      .from("bottlings")
      .select("id, name, name_kr, age_years, abv, cask_type")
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
      { "@type": "ListItem", position: 1, name: "홈", item: "https://dswhiskey.com/" },
      { "@type": "ListItem", position: 2, name: "증류소", item: "https://dswhiskey.com/distilleries" },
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
        ← 증류소 목록
      </Link>

      <div className="mt-3 flex items-baseline gap-2 text-sm text-neutral-400">
        <span>{COUNTRY_FLAG[d.country]}</span>
        <span>{COUNTRY_LABEL[d.country]}</span>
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
          편집
        </Link>
      </div>

      <dl className="mt-6 grid grid-cols-3 gap-x-4 gap-y-3 text-sm">
        <div>
          <dt className="text-xs uppercase tracking-wide text-neutral-500">설립</dt>
          <dd className="mt-0.5">{d.founded_year ?? "—"}</dd>
        </div>
        <div>
          <dt className="text-xs uppercase tracking-wide text-neutral-500">상태</dt>
          <dd className="mt-0.5">
            {d.status === "active" ? "가동 중" : d.status === "silent" ? "침묵" : d.status === "closed" ? "폐쇄" : d.status}
            {d.closed_year && ` (${d.closed_year})`}
          </dd>
        </div>
        {d.website && (
          <div>
            <dt className="text-xs uppercase tracking-wide text-neutral-500">웹사이트</dt>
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
            보틀링 <span className="text-sm text-neutral-500">({bottlings?.length ?? 0})</span>
          </h2>
          <Link
            href={`/contribute/bottling/new?distillery_id=${d.id}`}
            className="text-sm text-amber-300 hover:underline"
          >
            + 이 증류소에 보틀링 추가
          </Link>
        </div>
        {bottlings && bottlings.length > 0 ? (
          <ul className="space-y-2">
            {bottlings.map((b) => (
              <li key={b.id}>
                <Link
                  href={`/whiskies/${b.id}`}
                  className="flex items-baseline justify-between rounded-md border border-neutral-900 bg-neutral-950 px-4 py-3 hover:border-amber-700/60"
                >
                  <span className="font-medium">{b.name_kr ?? b.name}</span>
                  <span className="text-xs text-neutral-500">
                    {formatAge(b.age_years)} · {formatAbv(b.abv)}
                    {b.cask_type && ` · ${CASK_LABEL[b.cask_type]}`}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-neutral-500">등록된 보틀링이 아직 없습니다.</p>
        )}
      </section>
    </main>
  );
}
