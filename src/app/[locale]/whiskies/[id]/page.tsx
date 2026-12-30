import Link from "next/link";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ChevronLeft, ChevronRight, Lock, Users } from "lucide-react";
import { getTranslations, getLocale } from "next-intl/server";
import { createClient } from "@/lib/supabase/server";
import { hideTasting as _hideTasting } from "@/lib/admin/actions";
import {
  COUNTRY_FLAG, CASK_LABEL,
  formatAge, formatAbv, formatScore,
} from "@/lib/format";
import { AddCollectionForm } from "./_add-collection";
import { BottlingGallery } from "@/components/bottle/bottling-gallery";
import { BottlingImageUploader } from "@/components/upload/image-uploader";
import { tastingPhotoUrl, bottlingImageUrl } from "@/lib/uploads/storage";
import { LikeButton } from "@/components/social/like-button";
import { CommentsThread } from "@/components/social/comments-thread";
import { ReportButton } from "@/components/social/report-button";
import { Flag } from "lucide-react";
import { ShareButton } from "@/components/share-button";
import { PriceSection } from "./_price-section";
import { WhiskyEditionCard } from "./_whisky-edition-card";
import { VerdictBox, VerdictEmpty, type VerdictData } from "./_verdict-box";
import { buildReviewSummary } from "@/lib/tastings/review-summary";
import { FlavorProfile } from "./_flavor-profile";
import { ScoreDistribution } from "./_score-distribution";
import { FlavorHighlights } from "./_flavor-highlights";
import { NotesFilterBar } from "@/components/social/notes-filter-bar";
import {
  loadSimilarTastersForBottling,
  type SimilarTaster,
} from "@/lib/social/similar-tasters";
import { SimilarTastersSection } from "@/components/social/similar-tasters-section";
import { loadBottlingFans, type BottlingFan } from "@/lib/social/bottling-fans";
import { BottlingFansSection } from "@/components/social/bottling-fans-section";
import {
  loadShelvesHoldingBottling,
  type PublicShelf,
} from "@/lib/shelves/load-public-shelves";
import { PublicShelfCard } from "@/components/shelves/public-shelf-card";
import {
  FLAVOR_COLUMN,
  FLAVOR_THRESHOLD,
  parseFlavors,
  type FlavorTag,
} from "@/lib/tastings/flavor-filters";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type { WhiskyCountry } from "@/types/database";

export const dynamic = "force-dynamic";

// React 19 form action은 void 반환 요구 — 서버 액션 캐스팅
type FormAction = (fd: FormData) => Promise<void>;
const hideTasting = _hideTasting as unknown as FormAction;

export async function generateMetadata({
  params,
}: {
  params: Params;
}): Promise<Metadata> {
  const { locale, id } = await params;
  const t = await getTranslations({ locale, namespace: "whisky.detail" });
  const tCountry = await getTranslations({ locale, namespace: "labels.country" });
  const tCask = await getTranslations({ locale, namespace: "labels.cask" });
  void tCountry;
  const supabase = await createClient();

  const [bottlingRes, statsRes] = await Promise.all([
    supabase
      .from("bottlings")
      .select(`
        name, name_kr, age_years, abv, cask_type, bottler, bottler_name,
        distillery:distilleries(name, name_kr)
      `)
      .eq("id", id)
      .maybeSingle(),
    supabase
      .from("tastings")
      .select("score", { count: "exact", head: false })
      .eq("bottling_id", id)
      .eq("visibility", "public"),
  ]);

  const b = bottlingRes.data;
  if (!b) return { title: t("notFoundTitle") };

  const d = Array.isArray(b.distillery) ? b.distillery[0] : b.distillery;
  const displayName = b.name_kr ?? b.name;
  const distilleryName = d?.name_kr ?? d?.name ?? "";

  const reviewCount = statsRes.count ?? 0;
  const scores = (statsRes.data ?? [])
    .map((r) => Number(r.score))
    .filter((n) => Number.isFinite(n) && n > 0);
  const avgScore = scores.length > 0
    ? Math.round(scores.reduce((sum, s) => sum + s, 0) / scores.length)
    : null;

  const titleParts: string[] = [displayName];
  if (reviewCount > 0) {
    titleParts.push(
      avgScore !== null
        ? t("metaTitleReviewsAndScore", { count: reviewCount, avg: avgScore })
        : t("metaTitleReviews", { count: reviewCount }),
    );
  }
  const title = titleParts.join(" · ");

  const descParts: string[] = [];
  if (distilleryName) descParts.push(`${distilleryName} ${displayName}`);
  else descParts.push(displayName);

  const specs: string[] = [];
  if (b.age_years) specs.push(formatAge(b.age_years, locale));
  if (b.abv) specs.push(`ABV ${b.abv}%`);
  if (b.cask_type) {
    try {
      specs.push(tCask(b.cask_type as never));
    } catch {
      specs.push(CASK_LABEL[b.cask_type as keyof typeof CASK_LABEL] ?? b.cask_type);
    }
  }
  if (specs.length > 0) descParts.push(specs.join(" · "));

  if (reviewCount > 0) {
    descParts.push(
      avgScore !== null
        ? t("metaDescReviewsAndAvg", { count: reviewCount, avg: avgScore })
        : t("metaDescReviews", { count: reviewCount }),
    );
  } else {
    descParts.push(t("metaDescEmpty"));
  }

  const description = descParts.join(" · ");
  const canonicalUrl = `https://dswhiskey.com/whiskies/${id}`;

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

type Params = Promise<{ locale: string; id: string }>;
type SearchParams = Promise<{
  notes_sort?: string;
  notes_page?: string;
  notes_min_score?: string;
  notes_buyback?: string;
  notes_flavors?: string;
}>;

const NOTES_MIN_SCORES = new Set(["80", "85", "90"]);

const NOTES_PER_PAGE = 20;
const NOTES_SORTS = [
  { value: "recent" },
  { value: "score" },
  { value: "likes" },
] as const;
type NotesSort = (typeof NOTES_SORTS)[number]["value"];

function computeMedianKrw(
  rows: { purchase_price: number | string | null; purchase_currency: string | null }[],
  rates: Map<string, { krw_per_unit: number; fetched_at: string }>,
): { median: number | null; count: number } {
  const values: number[] = [];
  for (const r of rows) {
    if (r.purchase_price == null) continue;
    const price = Number(r.purchase_price);
    if (!Number.isFinite(price) || price <= 0) continue;
    const currency = r.purchase_currency ?? "KRW";
    if (currency === "KRW") {
      values.push(price);
      continue;
    }
    const rate = rates.get(currency);
    if (rate?.krw_per_unit) values.push(price * rate.krw_per_unit);
  }
  if (values.length === 0) return { median: null, count: 0 };
  values.sort((a, b) => a - b);
  const mid = Math.floor(values.length / 2);
  const median =
    values.length % 2 === 0 ? (values[mid - 1] + values[mid]) / 2 : values[mid];
  return { median: Math.round(median), count: values.length };
}

export default async function BottlingDetailPage({
  params,
  searchParams,
}: {
  params: Params;
  searchParams: SearchParams;
}) {
  const { id } = await params;
  const sp = await searchParams;
  const t = await getTranslations("whisky.detail");
  const tFlavor = await getTranslations("whisky.detail.flavorHighlights");
  const tCountry = await getTranslations("labels.country");
  const tCask = await getTranslations("labels.cask");
  const tBottler = await getTranslations("labels.bottler");
  const locale = await getLocale();
  const flavorLabels: FlavorLabels = {
    sweetness: tFlavor("sweetness"),
    smokiness: tFlavor("smokiness"),
    fruitiness: tFlavor("fruitiness"),
    spiciness: tFlavor("spiciness"),
    smoothness: tFlavor("smoothness"),
    complexity: tFlavor("complexity"),
    finishLength: tFlavor("finishLength"),
  };
  const notesSort: NotesSort = NOTES_SORTS.some((s) => s.value === sp.notes_sort)
    ? (sp.notes_sort as NotesSort)
    : "recent";
  const notesPage = Math.max(1, Number(sp.notes_page) || 1);
  const notesOffset = (notesPage - 1) * NOTES_PER_PAGE;
  const notesMinScore: string | null = NOTES_MIN_SCORES.has(sp.notes_min_score ?? "")
    ? (sp.notes_min_score as string)
    : null;
  const notesBuyback = sp.notes_buyback === "1";
  const notesFlavors: FlavorTag[] = parseFlavors(sp.notes_flavors);
  const supabase = await createClient();

  const { data: b } = await supabase
    .from("bottlings")
    .select(`
      id, name, name_kr, age_years, abv, vintage_year, bottling_year,
      cask_type, bottler, bottler_name, bottle_size_ml, total_bottles, notes,
      created_by,
      distillery:distilleries(id, name, name_kr, country, region, status, founded_year)
    `)
    .eq("id", id)
    .maybeSingle();

  if (!b) notFound();

  const d = Array.isArray(b.distillery) ? b.distillery[0] : b.distillery;

  const {
    data: { user },
  } = await supabase.auth.getUser();

  let isAdmin = false;
  if (user) {
    const { data: adminRow } = await supabase
      .from("profiles")
      .select("is_admin")
      .eq("id", user.id)
      .maybeSingle();
    isAdmin = adminRow?.is_admin ?? false;
  }

  // 유사 취향 테이스터 (viewer 있을 때만) — 별도 병렬 fetch
  const similarTastersPromise: Promise<SimilarTaster[]> = user
    ? loadSimilarTastersForBottling(supabase, id, user.id)
    : Promise.resolve<SimilarTaster[]>([]);
  const bottlingFansPromise: Promise<BottlingFan[]> = loadBottlingFans(supabase, id, {
    excludeUserId: user?.id ?? null,
  });
  const holdingShelvesPromise: Promise<PublicShelf[]> = loadShelvesHoldingBottling(
    supabase,
    id,
    { limit: 4, excludeUserId: user?.id ?? null },
  );

  let tastingsQuery = supabase
    .from("tastings")
    .select(
      "id, tasted_at, score, notes, photos, visibility, user_id, like_count, comment_count, would_buy_again, value_for_money, recommended_for, purchase_price, purchase_currency, sweetness, smokiness, fruitiness, spiciness, smoothness, complexity, finish_length",
      { count: "exact" },
    )
    .eq("bottling_id", id);
  if (notesMinScore !== null) tastingsQuery = tastingsQuery.gte("score", Number(notesMinScore));
  if (notesBuyback) tastingsQuery = tastingsQuery.eq("would_buy_again", true);
  for (const f of notesFlavors) {
    tastingsQuery = tastingsQuery.gte(FLAVOR_COLUMN[f], FLAVOR_THRESHOLD);
  }
  switch (notesSort) {
    case "score":
      tastingsQuery = tastingsQuery.order("score", { ascending: false, nullsFirst: false });
      break;
    case "likes":
      tastingsQuery = tastingsQuery.order("like_count", { ascending: false });
      break;
    case "recent":
    default:
      tastingsQuery = tastingsQuery.order("tasted_at", { ascending: false });
      break;
  }
  const tastingsQueryPaged = tastingsQuery.range(notesOffset, notesOffset + NOTES_PER_PAGE - 1);

  const [
    { data: tastingsRaw, count: tastingsCount },
    { data: images },
    { data: pricesRaw },
    { data: extReview },
    { data: ratesRaw },
    { data: verdictRaw },
    { data: verdictPriceRowsRaw },
  ] = await Promise.all([
    tastingsQueryPaged,
    supabase
      .from("bottling_images")
      .select("id, storage_path, caption, uploaded_by")
      .eq("bottling_id", id)
      .order("sort_order")
      .order("created_at"),
    supabase
      .from("price_records")
      .select("id, price, currency, source, source_url, place, recorded_at, user_id")
      .eq("bottling_id", id)
      .order("recorded_at", { ascending: false })
      .limit(10),
    supabase
      .from("bottling_external_reviews")
      .select("*")
      .eq("bottling_id", id)
      .eq("source", "whisky_edition")
      .maybeSingle(),
    supabase.from("currency_rates").select("code, krw_per_unit, fetched_at"),
    supabase
      .from("bottling_verdict_stats")
      .select("*")
      .eq("bottling_id", id)
      .maybeSingle(),
    supabase
      .from("tastings")
      .select("purchase_price, purchase_currency")
      .eq("bottling_id", id)
      .eq("visibility", "public")
      .not("purchase_price", "is", null),
  ]);

  const { data: ratingRowsRaw } = await supabase
    .from("tastings")
    .select("score, value_for_money")
    .eq("bottling_id", id)
    .eq("visibility", "public");
  const ratingRows = (ratingRowsRaw ?? []) as Array<{
    score: number | null;
    value_for_money: number | null;
  }>;
  const scores: number[] = ratingRows
    .map((r) => r.score)
    .filter((v): v is number => typeof v === "number");
  const valueForMoney: number[] = ratingRows
    .map((r) => r.value_for_money)
    .filter((v): v is number => typeof v === "number");

  const rates = new Map(
    (ratesRaw ?? []).map((r) => [
      r.code,
      { krw_per_unit: Number(r.krw_per_unit), fetched_at: r.fetched_at },
    ]),
  );

  const { median: medianKrwAll, count: medianKrwCount } = computeMedianKrw(
    verdictPriceRowsRaw ?? [],
    rates,
  );

  const verdictBase = verdictRaw as VerdictData & {
    avg_sweetness: number | null;
    avg_smokiness: number | null;
    avg_fruitiness: number | null;
    avg_spiciness: number | null;
    avg_smoothness: number | null;
    avg_complexity: number | null;
    avg_finish_length: number | null;
  } | null;

  const verdict = verdictBase
    ? {
        ...verdictBase,
        median_price_krw: medianKrwAll,
        price_data_count: medianKrwCount,
      }
    : null;

  const priceUserIds = Array.from(
    new Set((pricesRaw ?? []).map((p) => p.user_id).filter((v): v is string => !!v)),
  );
  const priceProfilesById = new Map<string, { username: string; display_name: string | null }>();
  if (priceUserIds.length > 0) {
    const { data: profs } = await supabase
      .from("profiles")
      .select("id, username, display_name")
      .in("id", priceUserIds);
    for (const p of profs ?? []) {
      priceProfilesById.set(p.id, { username: p.username, display_name: p.display_name });
    }
  }
  const prices = (pricesRaw ?? []).map((r) => ({
    ...r,
    profile: r.user_id ? priceProfilesById.get(r.user_id) ?? null : null,
  }));

  const userIds = Array.from(new Set((tastingsRaw ?? []).map((t) => t.user_id)));
  const profilesById = new Map<string, { username: string; display_name: string | null }>();
  if (userIds.length > 0) {
    const { data: profs } = await supabase
      .from("profiles")
      .select("id, username, display_name")
      .in("id", userIds);
    for (const p of profs ?? []) {
      profilesById.set(p.id, { username: p.username, display_name: p.display_name });
    }
  }
  const myLikedIds = new Set<string>();
  if (user && tastingsRaw && tastingsRaw.length > 0) {
    const { data: myLikes } = await supabase
      .from("tasting_likes")
      .select("tasting_id")
      .eq("user_id", user.id)
      .in("tasting_id", tastingsRaw.map((t) => t.id));
    for (const l of myLikes ?? []) myLikedIds.add(l.tasting_id);
  }

  const tastings = (tastingsRaw ?? []).map((t) => ({
    ...t,
    profile: profilesById.get(t.user_id) ?? null,
    liked: myLikedIds.has(t.id),
  }));

  const avgScore = verdict?.avg_score ?? null;
  const totalReviews = verdict?.total_reviews ?? 0;

  const [similarTasters, bottlingFans, holdingShelves] = await Promise.all([
    similarTastersPromise,
    bottlingFansPromise,
    holdingShelvesPromise,
  ]);

  // ─── schema.org JSON-LD (Rich Result for Google) ───
  const displayNameForLd = b.name_kr ?? b.name;
  const distilleryNameForLd = d?.name_kr ?? d?.name ?? "";
  const firstImageUrl = images && images.length > 0
    ? bottlingImageUrl(images[0].storage_path)
    : null;

  const productLd: Record<string, unknown> = {
    "@context": "https://schema.org",
    "@type": "Product",
    name: displayNameForLd,
    description: [
      distilleryNameForLd && `${distilleryNameForLd} ${displayNameForLd}`,
      b.age_years && formatAge(b.age_years, locale),
      b.abv && `ABV ${b.abv}%`,
      b.cask_type && (CASK_LABEL[b.cask_type as keyof typeof CASK_LABEL] ?? b.cask_type),
    ].filter(Boolean).join(" · "),
    category: "Whiskey",
    url: `https://dswhiskey.com/whiskies/${id}`,
    ...(firstImageUrl && { image: firstImageUrl }),
    ...(distilleryNameForLd && {
      brand: { "@type": "Brand", name: distilleryNameForLd },
    }),
    ...(totalReviews > 0 && avgScore != null && {
      aggregateRating: {
        "@type": "AggregateRating",
        ratingValue: avgScore,
        bestRating: 100,
        worstRating: 0,
        reviewCount: totalReviews,
      },
    }),
  };

  const breadcrumbLd = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: t("home"), item: "https://dswhiskey.com/" },
      { "@type": "ListItem", position: 2, name: t("catalog"), item: "https://dswhiskey.com/whiskies" },
      { "@type": "ListItem", position: 3, name: displayNameForLd },
    ],
  };

  return (
    <main className="mx-auto max-w-5xl px-4 py-10 sm:px-6 lg:py-14">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(productLd) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbLd) }}
      />
      <Link
        href="/whiskies"
        className="inline-flex items-center gap-1 text-sm text-muted-foreground transition-colors hover:text-foreground"
      >
        <ChevronLeft className="size-3.5" />
        {t("catalogBreadcrumb")}
      </Link>

      <div className="mt-6 grid grid-cols-1 gap-10 md:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
        {/* ─── 왼쪽: 갤러리 ─── */}
        <div>
          <BottlingGallery images={images ?? []} currentUserId={user?.id ?? null} />
          {user && (
            <div className="mt-3">
              <BottlingImageUploader bottlingId={b.id} />
            </div>
          )}
        </div>

        {/* ─── 오른쪽: 정보 ─── */}
        <div>
          <div className="flex items-baseline gap-2 text-sm text-muted-foreground">
            {d && (
              <>
                <span>{COUNTRY_FLAG[d.country as WhiskyCountry]}</span>
                <Link href={`/distilleries/${d.id}`} className="transition-colors hover:text-foreground">
                  {d.name_kr ?? d.name}
                  {d.name_kr && d.name_kr !== d.name && (
                    <span className="ml-1 text-muted-foreground/60">· {d.name}</span>
                  )}
                </Link>
                <span className="text-border">·</span>
                <span>{d.region ?? tCountry(d.country as WhiskyCountry)}</span>
              </>
            )}
          </div>

          <div className="mt-2 flex items-start justify-between gap-3">
            <h1 className="font-serif text-4xl leading-tight tracking-tight">{b.name_kr ?? b.name}</h1>
            <div className="flex shrink-0 items-center gap-2 self-start">
              <Link
                href={`/whiskies/compare?a=${b.id}`}
                className="rounded-md border border-border px-3 py-1 text-xs text-muted-foreground transition-colors hover:border-foreground/40 hover:text-foreground"
                title={t("compareTooltip")}
              >
                {t("compare")}
              </Link>
              <Link
                href={`/whiskies/${b.id}/history`}
                className="rounded-md border border-border px-3 py-1 text-xs text-muted-foreground transition-colors hover:border-foreground/40 hover:text-foreground"
                title={t("historyTooltip")}
              >
                {t("history")}
              </Link>
              <ShareButton
                title={`${displayNameForLd} | ds.whiskey`}
                text={t("shareText", {
                  distillery: distilleryNameForLd ? `${distilleryNameForLd} ` : "",
                  name: displayNameForLd,
                })}
                url={`/whiskies/${b.id}`}
              />
              {user && (
                <Link
                  href={`/whiskies/${b.id}/edit`}
                  className="rounded-md border border-border px-3 py-1 text-xs text-muted-foreground transition-colors hover:border-foreground/40 hover:text-foreground"
                  title={t("editInfoTooltip")}
                >
                  {t("editInfo")}
                </Link>
              )}
              <ReportButton
                targetTable="bottling"
                targetId={b.id}
                ownerId={null}
                currentUserId={user?.id ?? null}
                loginHref={`/login?next=/whiskies/${b.id}`}
                label={
                  <span className="inline-flex items-center gap-1">
                    <Flag className="size-3" />
                    {t("report")}
                  </span>
                }
                className="rounded-md border border-border px-3 py-1 text-xs text-muted-foreground transition-colors hover:border-red-700/50 hover:text-red-300"
              />
            </div>
          </div>
          {b.name_kr && b.name_kr !== b.name && (
            <p className="mt-1 text-sm text-muted-foreground/70">{b.name}</p>
          )}

          {avgScore !== null && (
            <div className="mt-4 flex items-baseline gap-2">
              <span className="font-serif text-4xl text-primary">{avgScore}</span>
              <span className="text-xs text-muted-foreground">
                {t("scoreOutOf", { count: totalReviews })}
              </span>
            </div>
          )}

          {verdict && (
            <FlavorHighlights
              data={{
                avg_sweetness: verdict.avg_sweetness,
                avg_smokiness: verdict.avg_smokiness,
                avg_fruitiness: verdict.avg_fruitiness,
                avg_spiciness: verdict.avg_spiciness,
                avg_smoothness: verdict.avg_smoothness,
                avg_complexity: verdict.avg_complexity,
                avg_finish_length: verdict.avg_finish_length,
              }}
            />
          )}

          <dl className="mt-7 grid grid-cols-2 gap-x-4 gap-y-4 text-sm">
            <Stat label={t("stats.age")} value={formatAge(b.age_years, locale)} />
            <Stat label={t("stats.abv")} value={formatAbv(b.abv)} />
            <Stat label={t("stats.cask")} value={b.cask_type ? tCask(b.cask_type) : "—"} />
            <Stat
              label={t("stats.bottler")}
              value={tBottler(b.bottler) + (b.bottler_name ? ` · ${b.bottler_name}` : "")}
            />
            {b.vintage_year && <Stat label={t("stats.vintage")} value={String(b.vintage_year)} />}
            {b.bottling_year && <Stat label={t("stats.bottlingYear")} value={String(b.bottling_year)} />}
            {b.bottle_size_ml && <Stat label={t("stats.size")} value={`${b.bottle_size_ml}ml`} />}
            {b.total_bottles && <Stat label={t("stats.totalBottles")} value={t("stats.bottlesSuffix", { n: b.total_bottles })} />}
          </dl>

          {b.notes && (
            <p className="mt-7 whitespace-pre-wrap text-sm leading-relaxed text-foreground/85">{b.notes}</p>
          )}

          <div className="mt-8 border-t border-border pt-6">
            <h2 className="mb-3 text-[11px] font-medium uppercase tracking-[0.16em] text-muted-foreground">
              {t("myCollection")}
            </h2>
            {user ? (
              <AddCollectionForm bottlingId={b.id} />
            ) : (
              <p className="text-sm text-muted-foreground">
                {t.rich("loginToAddCollection", {
                  a: (chunks) => (
                    <Link href="/login" className="text-primary hover:underline">
                      {chunks}
                    </Link>
                  ),
                })}
              </p>
            )}
          </div>
        </div>
      </div>

      {/* ─── "살까? 말까?" verdict ─── */}
      {verdict && verdict.total_reviews > 0 ? (
        <VerdictBox
          data={verdict}
          summary={buildReviewSummary({
            total_reviews: verdict.total_reviews,
            avg_score: verdict.avg_score,
            buy_again_yes: verdict.buy_again_yes,
            buy_again_responses: verdict.buy_again_responses,
            avg_value_for_money: verdict.avg_value_for_money,
            avg_sweetness: verdict.avg_sweetness,
            avg_smokiness: verdict.avg_smokiness,
            avg_fruitiness: verdict.avg_fruitiness,
            avg_spiciness: verdict.avg_spiciness,
            avg_smoothness: verdict.avg_smoothness,
            avg_complexity: verdict.avg_complexity,
            avg_finish_length: verdict.avg_finish_length,
          })}
        />
      ) : (
        <VerdictEmpty />
      )}
      <FlavorProfile
        data={
          verdict ?? {
            avg_sweetness: null,
            avg_smokiness: null,
            avg_fruitiness: null,
            avg_spiciness: null,
            avg_smoothness: null,
            avg_complexity: null,
            avg_finish_length: null,
          }
        }
      />

      <ScoreDistribution scores={scores} valueForMoney={valueForMoney} />

      {extReview && <WhiskyEditionCard review={extReview} rates={rates} />}

      <PriceSection
        bottlingId={b.id}
        records={prices}
        currentUserId={user?.id ?? null}
      />

      {bottlingFans.length > 0 && (
        <div className="mt-10">
          <BottlingFansSection fans={bottlingFans} />
        </div>
      )}

      {holdingShelves.length > 0 && (
        <section className="mt-10">
          <div className="mb-4 flex items-baseline justify-between gap-3">
            <h2 className="font-serif text-xl tracking-tight">
              {t("shelvesHoldingThis")}
            </h2>
            <Link
              href="/community/shelves"
              className="text-xs text-muted-foreground transition-colors hover:text-foreground"
            >
              {t("moreShelves")}
            </Link>
          </div>
          <div className="grid grid-cols-2 gap-x-3 gap-y-5 sm:grid-cols-3 lg:grid-cols-4">
            {holdingShelves.map((s) => (
              <PublicShelfCard key={s.id} shelf={s} />
            ))}
          </div>
        </section>
      )}

      {similarTasters.length > 0 && (
        <div className="mt-10">
          <SimilarTastersSection tasters={similarTasters} />
        </div>
      )}

      {/* ─── 테이스팅 노트 ─── */}
      <section id="tasting-notes" className="mt-14 border-t border-border pt-8 scroll-mt-4">
        <div className="mb-4 flex items-baseline justify-between gap-4">
          <h2 className="font-serif text-2xl tracking-tight">
            {t("tastingNotes")}
            {tastingsCount ? (
              <span className="ml-2 text-sm font-normal text-muted-foreground">
                · {tastingsCount.toLocaleString()}
              </span>
            ) : null}
          </h2>
          {user ? (
            <Link
              href={`/whiskies/${b.id}/tastings/new`}
              className={cn(buttonVariants({ size: "sm" }))}
            >
              {t("writeNote")}
            </Link>
          ) : (
            <Link
              href={`/login?next=/whiskies/${b.id}/tastings/new`}
              className="text-sm text-primary hover:underline"
            >
              {t("loginAndWrite")}
            </Link>
          )}
        </div>

        <NotesFilterBar
          sort={notesSort}
          minScore={notesMinScore}
          buyback={notesBuyback}
          flavors={notesFlavors}
        />

        <ul className="space-y-4">
          {tastings.map((tn) => {
            const p = tn.profile;
            return (
              <li key={tn.id} className="rounded-xl border border-border bg-card/50 p-5 transition-colors hover:bg-card">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
                  <span className="flex flex-wrap items-center gap-2">
                    {p?.username ? (
                      <Link href={`/profile/${p.username}`} className="font-medium text-foreground/85 transition-colors hover:text-foreground">
                        {p.display_name ?? p.username}
                      </Link>
                    ) : (
                      <span className="text-foreground/60">{t("anonymous")}</span>
                    )}
                    <span className="text-border">·</span>
                    <Link
                      href={`/tastings/${tn.id}`}
                      className="tabular-nums transition-colors hover:text-foreground"
                      title={t("noteDateTooltip")}
                    >
                      {tn.tasted_at}
                    </Link>
                    {tn.user_id === user?.id && (
                      <>
                        <span className="rounded-full bg-primary/15 px-2 py-0.5 text-[10px] font-medium text-primary">
                          {t("myNote")}
                        </span>
                        <Link
                          href={`/tastings/${tn.id}/edit`}
                          className="text-[10px] text-muted-foreground/80 underline-offset-2 hover:text-foreground hover:underline"
                        >
                          {t("editNote")}
                        </Link>
                      </>
                    )}
                    {tn.visibility !== "public" && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-secondary px-2 py-0.5 text-[10px] text-muted-foreground">
                        {tn.visibility === "private" ? <Lock className="size-2.5" /> : <Users className="size-2.5" />}
                        {tn.visibility === "private" ? t("visibilityPrivate") : t("visibilityFollowers")}
                      </span>
                    )}
                  </span>
                  <span className="font-serif text-base text-primary">{formatScore(tn.score, locale)}</span>
                </div>
                <div className="mt-2 flex flex-wrap items-center gap-2 text-xs">
                  {tn.would_buy_again === true && (
                    <span className="rounded-full border border-emerald-700/40 bg-emerald-400/10 px-2 py-0.5 text-emerald-300">
                      {t("buyAgainYes")}
                    </span>
                  )}
                  {tn.would_buy_again === false && (
                    <span className="rounded-full border border-rose-700/40 bg-rose-400/10 px-2 py-0.5 text-rose-300">
                      {t("buyAgainNo")}
                    </span>
                  )}
                  {tn.value_for_money !== null && (
                    <span className="rounded-full border border-border bg-secondary/30 px-2 py-0.5 text-muted-foreground">
                      {t("valueForMoney", { value: tn.value_for_money })}
                    </span>
                  )}
                  {tn.purchase_price !== null && (
                    <span className="rounded-full border border-border bg-secondary/30 px-2 py-0.5 text-muted-foreground">
                      {t("purchasePrice", {
                        currency: tn.purchase_currency ?? "KRW",
                        price: Number(tn.purchase_price).toLocaleString(),
                      })}
                    </span>
                  )}
                  {pickTastingFlavorLabels(tn, flavorLabels).map((label) => (
                    <span
                      key={label}
                      className="rounded-full border border-amber-400/40 bg-amber-400/10 px-2 py-0.5 text-amber-300"
                    >
                      {label}
                    </span>
                  ))}
                </div>
                {tn.notes && (
                  <p className="mt-3 whitespace-pre-wrap text-sm leading-relaxed text-foreground/90">{tn.notes}</p>
                )}
                {tn.photos && tn.photos.length > 0 && (
                  <div className="mt-4 flex flex-wrap gap-2">
                    {tn.photos.map((path) => {
                      const url = tastingPhotoUrl(path);
                      return url ? (
                        <a
                          key={path}
                          href={url}
                          target="_blank"
                          rel="noopener"
                          className="h-20 w-20 overflow-hidden rounded-md border border-border transition-colors hover:border-foreground/30"
                        >
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img src={url} alt="" className="h-full w-full object-cover" />
                        </a>
                      ) : null;
                    })}
                  </div>
                )}

                <div className="mt-4 flex items-center justify-end gap-3 border-t border-border pt-3">
                  {isAdmin && (
                    <form action={hideTasting} className="mr-auto inline-flex items-center gap-1">
                      <input type="hidden" name="tasting_id" value={tn.id} />
                      <input
                        name="reason"
                        placeholder={t("reasonPlaceholder")}
                        maxLength={200}
                        className="w-28 rounded border border-border bg-background/60 px-2 py-1 text-[10px] text-foreground/90 focus:border-rose-400 focus:outline-none"
                      />
                      <button
                        type="submit"
                        className="rounded-md border border-rose-700/50 bg-rose-900/10 px-2.5 py-1 text-[11px] font-medium text-rose-300 hover:border-rose-500 hover:bg-rose-900/20"
                        title={t("adminHideTooltip")}
                      >
                        {t("adminHide")}
                      </button>
                    </form>
                  )}
                  <ReportButton
                    targetTable="tasting"
                    targetId={tn.id}
                    ownerId={tn.user_id}
                    currentUserId={user?.id ?? null}
                    loginHref={`/login?next=/whiskies/${b.id}`}
                  />
                  <CommentsThread
                    tastingId={tn.id}
                    initialCount={tn.comment_count}
                    currentUserId={user?.id ?? null}
                    loginHref={`/login?next=/whiskies/${b.id}`}
                  />
                  <LikeButton
                    tastingId={tn.id}
                    initialLiked={tn.liked}
                    initialCount={tn.like_count}
                    currentUserId={user?.id ?? null}
                    loginHref={`/login?next=/whiskies/${b.id}`}
                  />
                </div>
              </li>
            );
          })}
          {tastings.length === 0 && (
            <li className="rounded-xl border border-border bg-card/40 p-10 text-center text-sm text-muted-foreground">
              {notesPage > 1
                ? t("notesEmptyPage")
                : t("notesEmpty")}
            </li>
          )}
        </ul>

        <NotesPagination
          bottlingId={b.id}
          page={notesPage}
          total={tastingsCount ?? 0}
          sort={notesSort}
          minScore={notesMinScore}
          buyback={notesBuyback}
          flavors={notesFlavors}
        />
      </section>
    </main>
  );
}

const CARD_FLAVOR_TAGS = [
  { key: "sweetness",     labelKey: "sweetness" as const },
  { key: "smokiness",     labelKey: "smokiness" as const },
  { key: "fruitiness",    labelKey: "fruitiness" as const },
  { key: "spiciness",     labelKey: "spiciness" as const },
  { key: "smoothness",    labelKey: "smoothness" as const },
  { key: "complexity",    labelKey: "complexity" as const },
  { key: "finish_length", labelKey: "finishLength" as const },
] as const;
const CARD_FLAVOR_THRESHOLD = 7;
const CARD_FLAVOR_MAX = 3;

type FlavorLabels = Record<(typeof CARD_FLAVOR_TAGS)[number]["labelKey"], string>;

function pickTastingFlavorLabels(
  row: Record<string, unknown>,
  labels: FlavorLabels,
): string[] {
  const scored: { label: string; value: number }[] = [];
  for (const tag of CARD_FLAVOR_TAGS) {
    const v = row[tag.key];
    if (typeof v === "number" && v >= CARD_FLAVOR_THRESHOLD) {
      scored.push({ label: labels[tag.labelKey], value: v });
    }
  }
  scored.sort((a, b) => b.value - a.value);
  return scored.slice(0, CARD_FLAVOR_MAX).map((s) => s.label);
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-[11px] font-medium uppercase tracking-[0.14em] text-muted-foreground">{label}</dt>
      <dd className="mt-1 text-foreground">{value}</dd>
    </div>
  );
}

async function NotesPagination({
  bottlingId,
  page,
  total,
  sort,
  minScore,
  buyback,
  flavors,
}: {
  bottlingId: string;
  page: number;
  total: number;
  sort: NotesSort;
  minScore: string | null;
  buyback: boolean;
  flavors: FlavorTag[];
}) {
  const totalPages = Math.max(1, Math.ceil(total / NOTES_PER_PAGE));
  if (totalPages <= 1) return null;
  const tc = await getTranslations("common");

  const hrefFor = (p: number) => {
    const params = new URLSearchParams();
    if (sort !== "recent") params.set("notes_sort", sort);
    if (minScore) params.set("notes_min_score", minScore);
    if (buyback) params.set("notes_buyback", "1");
    if (flavors.length > 0) params.set("notes_flavors", flavors.join(","));
    if (p > 1) params.set("notes_page", String(p));
    const qs = params.toString();
    return `/whiskies/${bottlingId}${qs ? `?${qs}` : ""}#tasting-notes`;
  };

  const btn =
    "inline-flex items-center gap-1 rounded-md border border-border bg-card/40 px-3 py-1.5 text-sm transition-colors hover:border-foreground/30 hover:bg-card";
  const disabled = "pointer-events-none opacity-40";
  const prevDisabled = page <= 1;
  const nextDisabled = page >= totalPages;

  return (
    <nav className="mt-8 flex items-center justify-center gap-3 text-sm">
      <Link
        href={hrefFor(Math.max(1, page - 1))}
        aria-disabled={prevDisabled}
        scroll={false}
        className={btn + (prevDisabled ? " " + disabled : "")}
      >
        <ChevronLeft className="size-3.5" /> {tc("previous")}
      </Link>
      <span className="text-muted-foreground tabular-nums">
        {page} / {totalPages}
      </span>
      <Link
        href={hrefFor(Math.min(totalPages, page + 1))}
        aria-disabled={nextDisabled}
        scroll={false}
        className={btn + (nextDisabled ? " " + disabled : "")}
      >
        {tc("next")} <ChevronRight className="size-3.5" />
      </Link>
    </nav>
  );
}
