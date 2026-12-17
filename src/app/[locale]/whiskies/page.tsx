import { GlassWater, Plus, Search } from "lucide-react";
import { getTranslations, getLocale } from "next-intl/server";
import { createClient } from "@/lib/supabase/server";
import { WhiskyFilters } from "@/components/filters/whisky-filters";
import { SortSelect } from "@/components/filters/sort-select";
import { PageSizeSelect } from "@/components/filters/page-size-select";
import { Pagination } from "@/components/pagination";
import { BottleCard } from "@/components/bottle/bottle-card";
import { parseSearchParams } from "@/lib/whiskies/filters";
import type { WhiskyCountry } from "@/types/database";
import { FLAVOR_COLUMN, FLAVOR_THRESHOLD, FLAVOR_TAGS } from "@/lib/tastings/flavor-filters";
import { COUNTRY_FLAG, formatAge, formatAbv, formatKrwShort } from "@/lib/format";
import { bottlingImageUrl } from "@/lib/uploads/storage";

export const dynamic = "force-dynamic";

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export default async function WhiskiesPage({ searchParams }: { searchParams: SearchParams }) {
  const spObj = await searchParams;
  const filters = parseSearchParams(spObj);

  const t = await getTranslations("whisky.list");
  const tCountry = await getTranslations("labels.country");
  const tCask = await getTranslations("labels.cask");
  const tFlavor = await getTranslations("labels.flavor");
  const locale = await getLocale();
  const supabase = await createClient();

  const { data: distRegions } = await supabase
    .from("distilleries")
    .select("country, region");

  const regionsByCountry: Record<string, string[]> = {};
  for (const d of distRegions ?? []) {
    if (!d.region) continue;
    const key = d.country;
    if (!regionsByCountry[key]) regionsByCountry[key] = [];
    if (!regionsByCountry[key].includes(d.region)) regionsByCountry[key].push(d.region);
  }
  Object.values(regionsByCountry).forEach((arr) => arr.sort());

  const offset = (filters.page - 1) * filters.pageSize;
  let q = supabase.from("bottling_card_stats").select("*", { count: "exact" });

  if (filters.q) {
    // fuzzy RPC로 매칭 id 선정 → 기존 필터/정렬/페이징은 그대로 유지
    // 오타/음역 변형(맥켈란↔맥캘란) 커버
    const { data: fuzzyRows } = await supabase.rpc("search_bottlings_fuzzy", {
      q: filters.q,
      lim: 500,
    });
    const fuzzyIds = (fuzzyRows ?? []).map((r) => r.id);
    if (fuzzyIds.length === 0) {
      // 매칭 0개 — 결과 비도록 가짜 id
      q = q.eq("id", "00000000-0000-0000-0000-000000000000");
    } else {
      q = q.in("id", fuzzyIds);
    }
  }
  if (filters.country) q = q.eq("country", filters.country as WhiskyCountry);
  if (filters.region)  q = q.eq("region", filters.region);
  if (filters.cask)    q = q.eq("cask_type", filters.cask);
  if (filters.age_min !== null) q = q.gte("age_years", filters.age_min);
  if (filters.age_max !== null) q = q.lte("age_years", filters.age_max);
  if (filters.abv_min !== null) q = q.gte("abv", filters.abv_min);
  if (filters.abv_max !== null) q = q.lte("abv", filters.abv_max);
  for (const f of filters.flavors) {
    q = q.gte(`avg_${FLAVOR_COLUMN[f]}`, FLAVOR_THRESHOLD);
  }

  switch (filters.sort) {
    case "score":     q = q.order("avg_score",          { ascending: false, nullsFirst: false }); break;
    case "value":     q = q.order("avg_value_for_money", { ascending: false, nullsFirst: false }); break;
    case "buy_again": q = q.order("buy_again_pct",      { ascending: false, nullsFirst: false }); break;
    case "tastings":  q = q.order("tasting_count",      { ascending: false }); break;
    case "age_desc":  q = q.order("age_years",          { ascending: false, nullsFirst: false }); break;
    case "age_asc":   q = q.order("age_years",          { ascending: true,  nullsFirst: false }); break;
    case "abv_desc":  q = q.order("abv",                { ascending: false, nullsFirst: false }); break;
    case "name":      q = q.order("name",               { ascending: true }); break;
    case "recent":
    default:          q = q.order("created_at",         { ascending: false }); break;
  }

  q = q.range(offset, offset + filters.pageSize - 1);

  const { data: bottlings, count, error } = await q;

  const currentSP = new URLSearchParams();
  for (const [k, v] of Object.entries(spObj)) {
    if (typeof v === "string" && v) currentSP.set(k, v);
  }

  // ── 검색어가 증류소명과 매칭되면 상단 "증류소 라인업" 섹션으로 ──
  type MatchedLineupBottling = {
    id: string;
    name: string | null;
    name_kr: string | null;
    age_years: number | null;
    abv: number | null;
    cask_type: CaskType | null;
    label_image_url: string | null;
    avg_score: number | null;
    tasting_count: number | null;
    median_price_krw: number | null;
  };
  type MatchedDistillery = {
    id: string;
    name: string;
    name_kr: string | null;
    country: WhiskyCountry;
    region: string | null;
    bottling_count: number;
    lineup: MatchedLineupBottling[];
  };
  let matchedDistilleries: MatchedDistillery[] = [];

  if (filters.q && filters.page === 1) {
    // fuzzy 매칭 — 오타/음역 변형(맥켈란↔맥캘란) 커버
    const { data: distRows } = await supabase.rpc("search_distilleries_fuzzy", {
      q: filters.q,
      lim: 3,
    });

    const dists = (distRows ?? []) as Array<{
      id: string;
      name: string;
      name_kr: string | null;
      country: WhiskyCountry;
      region: string | null;
      match_score: number;
    }>;
    if (dists.length > 0) {
      const perDist = 8;
      const lineupResults = await Promise.all(
        dists.map((d) =>
          supabase
            .from("bottling_card_stats")
            .select(
              "id, name, name_kr, age_years, abv, cask_type, label_image_url, avg_score, tasting_count",
              { count: "exact" },
            )
            .eq("distillery_id", d.id)
            .order("tasting_count", { ascending: false, nullsFirst: false })
            .order("age_years", { ascending: true, nullsFirst: false })
            .limit(perDist),
        ),
      );

      const allBottlingIds: string[] = [];
      lineupResults.forEach((r) => {
        (r.data ?? []).forEach((b) => {
          if (b.id) allBottlingIds.push(b.id);
        });
      });

      const priceMap = new Map<string, number | null>();
      if (allBottlingIds.length > 0) {
        const { data: priceRows } = await supabase
          .from("bottling_verdict_stats")
          .select("bottling_id, median_price_krw")
          .in("bottling_id", allBottlingIds);
        (priceRows ?? []).forEach((row) => {
          if (row.bottling_id) priceMap.set(row.bottling_id, row.median_price_krw);
        });
      }

      matchedDistilleries = dists.map((d, idx) => {
        const r = lineupResults[idx];
        const lineup: MatchedLineupBottling[] = (r?.data ?? []).map((b) => ({
          id: b.id as string,
          name: b.name,
          name_kr: b.name_kr,
          age_years: b.age_years,
          abv: b.abv,
          cask_type: b.cask_type as CaskType | null,
          label_image_url: b.label_image_url,
          avg_score: b.avg_score,
          tasting_count: b.tasting_count,
          median_price_krw: b.id ? (priceMap.get(b.id) ?? null) : null,
        }));
        return {
          id: d.id,
          name: d.name,
          name_kr: d.name_kr,
          country: d.country,
          region: d.region,
          bottling_count: r?.count ?? lineup.length,
          lineup,
        };
      });
    }
  }

  return (
    <main className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:py-14">
      {/* Header */}
      <div className="mb-10 flex flex-wrap items-end justify-between gap-6">
        <div>
          <h1 className="font-serif text-4xl tracking-tight">{t("title")}</h1>
          <div className="mt-2 flex items-baseline gap-3 text-sm text-muted-foreground">
            {count !== null && count !== undefined && (
              <span className="tabular-nums">{t("countLabel", { count: count.toLocaleString() })}</span>
            )}
            <span className="text-border">·</span>
            <Link
              href="/contribute/bottling/new"
              className="inline-flex items-center gap-1 text-primary transition-opacity hover:opacity-80"
            >
              <Plus className="size-3.5" />
              {t("addBottling")}
            </Link>
            <span className="text-border">·</span>
            <Link
              href="/whiskies/compare"
              className="text-primary transition-opacity hover:opacity-80"
            >
              {t("compare")}
            </Link>
          </div>
        </div>

        {/* Search */}
        <form className="flex w-full max-w-md items-center gap-0">
          {Object.entries(spObj).map(([k, v]) =>
            typeof v === "string" && v && k !== "q" && k !== "page" ? (
              <input key={k} type="hidden" name={k} value={v} />
            ) : null,
          )}
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <input
              name="q"
              defaultValue={filters.q}
              placeholder={t("searchPlaceholder")}
              className="w-full rounded-l-md border border-border bg-card py-2.5 pl-9 pr-3 text-sm placeholder:text-muted-foreground/60 focus:border-ring focus:outline-none"
            />
          </div>
          <button
            type="submit"
            className="rounded-r-md border border-l-0 border-border bg-card px-4 py-2.5 text-sm font-medium transition-colors hover:bg-accent"
          >
            {t("search")}
          </button>
        </form>
      </div>

      {matchedDistilleries.length > 0 && (
        <section className="mb-10 space-y-5">
          {matchedDistilleries.map((d) => (
            <div
              key={d.id}
              className="overflow-hidden rounded-xl border border-border bg-card/40"
            >
              <div className="flex items-end justify-between gap-3 border-b border-border/70 px-5 pb-3 pt-4">
                <div className="min-w-0">
                  <div className="text-[11px] uppercase tracking-wide text-muted-foreground">
                    {t("distillerySectionLabel")}
                  </div>
                  <Link
                    href={`/distilleries/${d.id}`}
                    className="group flex items-baseline gap-2"
                  >
                    <h2 className="font-serif text-xl leading-tight group-hover:text-primary">
                      {d.name_kr ?? d.name}
                    </h2>
                    {d.name_kr && d.name_kr !== d.name && (
                      <span className="text-sm text-muted-foreground/70">{d.name}</span>
                    )}
                  </Link>
                  <div className="mt-1 text-xs text-muted-foreground">
                    {COUNTRY_FLAG[d.country]} {d.region ?? ""}
                    {" · "}
                    {t("distilleryLineupMeta", { count: d.bottling_count })}
                  </div>
                </div>
                <Link
                  href={`/distilleries/${d.id}`}
                  className="shrink-0 text-xs text-primary hover:underline"
                >
                  {t("viewFullLineup")}
                </Link>
              </div>
              {d.lineup.length > 0 ? (
                <div className="flex gap-3 overflow-x-auto p-4">
                  {d.lineup.map((b) => {
                    const imgUrl = bottlingImageUrl(b.label_image_url);
                    const metaParts = [
                      b.cask_type && b.cask_type !== "unknown" ? tCask(b.cask_type) : null,
                      b.abv != null ? formatAbv(b.abv) : null,
                      b.age_years != null ? formatAge(b.age_years, locale) : null,
                    ].filter(Boolean);
                    return (
                      <Link
                        key={b.id}
                        href={`/whiskies/${b.id}`}
                        className="group flex w-36 shrink-0 flex-col rounded-lg border border-border bg-background/50 p-3 transition-colors hover:border-primary/50"
                      >
                        <div className="relative mb-2 flex aspect-square items-center justify-center overflow-hidden rounded-md bg-gradient-to-br from-amber-900/15 via-accent/30 to-background">
                          {imgUrl ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img
                              src={imgUrl}
                              alt={b.name ?? ""}
                              className="h-full w-full object-contain transition-transform duration-300 group-hover:scale-105"
                            />
                          ) : (
                            <GlassWater className="size-8 text-amber-200/40" strokeWidth={1.2} />
                          )}
                        </div>
                        {metaParts.length > 0 && (
                          <div className="truncate text-[10px] text-muted-foreground">
                            {metaParts.join(" · ")}
                          </div>
                        )}
                        <div className="mt-0.5 line-clamp-2 min-h-[2.5em] text-xs font-medium leading-snug">
                          {b.name_kr ?? b.name}
                        </div>
                        <div className="mt-1.5 flex items-baseline justify-between gap-1 text-[11px]">
                          {b.avg_score != null ? (
                            <span className="text-muted-foreground">
                              <span className="font-serif text-sm text-primary">{b.avg_score}</span>
                              <span className="ml-0.5">({b.tasting_count ?? 0})</span>
                            </span>
                          ) : (
                            <span className="text-muted-foreground/60">—</span>
                          )}
                          {b.median_price_krw != null && (
                            <span className="tabular-nums text-foreground/90">
                              {formatKrwShort(b.median_price_krw, locale)}
                            </span>
                          )}
                        </div>
                      </Link>
                    );
                  })}
                </div>
              ) : (
                <div className="px-5 py-4 text-sm text-muted-foreground">
                  {t("noBottlings")}
                </div>
              )}
            </div>
          ))}
        </section>
      )}

      <div className="grid grid-cols-1 gap-10 lg:grid-cols-[220px_1fr]">
        {/* Filters */}
        <div>
          <details className="rounded-lg border border-border bg-card p-4 lg:hidden">
            <summary className="cursor-pointer text-sm font-medium text-foreground">{t("filter")}</summary>
            <div className="mt-4">
              <WhiskyFilters filters={filters} regionsByCountry={regionsByCountry} />
            </div>
          </details>
          <div className="hidden lg:block">
            <WhiskyFilters filters={filters} regionsByCountry={regionsByCountry} />
          </div>
        </div>

        {/* Results */}
        <div>
          <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
            <ActiveFilterChips
              filters={filters}
              regionsByCountry={regionsByCountry}
              currentSP={currentSP}
              ageRangeLabel={(min, max) => t("ageRangeChip", { min, max })}
              abvRangeLabel={(min, max) => t("abvRangeChip", { min, max })}
              infinityLabel={t("infinity")}
              countryLabel={(c) => tCountry(c)}
              caskLabel={(c) => tCask(c)}
              flavorLabel={(f) => tFlavor(f as never)}
            />
            <div className="ml-auto flex items-center gap-2">
              <PageSizeSelect value={filters.pageSize} />
              <SortSelect value={filters.sort} />
            </div>
          </div>

          {error && (
            <div className="rounded-lg border border-destructive/30 bg-destructive/10 p-4 text-sm text-destructive">
              {error.message}
              <div className="mt-2 text-xs opacity-70">
                {t("migrationError")}
              </div>
            </div>
          )}

          {bottlings && bottlings.length > 0 ? (
            <ul className="grid grid-cols-2 gap-4 sm:grid-cols-3 xl:grid-cols-4">
              {bottlings.map((b) => (
                <li key={b.id}>
                  <BottleCard {...b} />
                </li>
              ))}
            </ul>
          ) : (
            !error && (
              <div className="rounded-xl border border-border bg-card/40 p-16 text-center">
                <p className="text-sm text-muted-foreground">
                  {filters.q
                    ? t("emptyQuery", { q: filters.q })
                    : t("emptyNoFilter")}
                </p>
                {filters.q && (
                  <Link
                    href={`/contribute/bottling/new?name_kr=${encodeURIComponent(filters.q)}`}
                    className="mt-5 inline-flex items-center gap-1.5 rounded-md border border-border bg-background px-4 py-2 text-sm text-primary transition-colors hover:border-primary/60"
                  >
                    <Plus className="size-3.5" />
                    {t("registerAsNew", { q: filters.q })}
                  </Link>
                )}
              </div>
            )
          )}

          <Pagination
            basePath="/whiskies"
            page={filters.page}
            pageSize={filters.pageSize}
            total={count ?? 0}
            currentSearchParams={currentSP}
          />
        </div>
      </div>
    </main>
  );
}

import type { CaskType } from "@/types/database";
import Link from "next/link";
import type { Filters } from "@/lib/whiskies/filters";

function ActiveFilterChips({
  filters, currentSP, ageRangeLabel, abvRangeLabel, infinityLabel,
  countryLabel, caskLabel, flavorLabel,
}: {
  filters: Filters;
  regionsByCountry: Record<string, string[]>;
  currentSP: URLSearchParams;
  ageRangeLabel: (min: string | number, max: string | number) => string;
  abvRangeLabel: (min: string | number, max: string | number) => string;
  infinityLabel: string;
  countryLabel: (c: WhiskyCountry) => string;
  caskLabel: (c: CaskType) => string;
  flavorLabel: (f: string) => string;
}) {
  type Chip = { label: string; key: keyof Filters; flavor?: string };
  const chips: Chip[] = [];
  if (filters.country) chips.push({ label: countryLabel(filters.country as WhiskyCountry), key: "country" });
  if (filters.region)  chips.push({ label: filters.region, key: "region" });
  if (filters.cask)    chips.push({ label: caskLabel(filters.cask as CaskType), key: "cask" });
  if (filters.age_min !== null || filters.age_max !== null) {
    chips.push({
      label: ageRangeLabel(filters.age_min ?? 0, filters.age_max ?? infinityLabel),
      key: "age_min",
    });
  }
  if (filters.abv_min !== null || filters.abv_max !== null) {
    chips.push({
      label: abvRangeLabel(filters.abv_min ?? 0, filters.abv_max ?? infinityLabel),
      key: "abv_min",
    });
  }
  for (const tag of filters.flavors) {
    const spec = FLAVOR_TAGS.find((t) => t.value === tag);
    if (spec) chips.push({ label: flavorLabel(spec.value), key: "flavors", flavor: tag });
  }

  if (chips.length === 0) return <div />;

  return (
    <div className="flex flex-wrap items-center gap-2">
      {chips.map((c, i) => {
        const sp = new URLSearchParams(currentSP);
        if (c.key === "country") { sp.delete("country"); sp.delete("region"); }
        else if (c.key === "age_min") { sp.delete("age_min"); sp.delete("age_max"); }
        else if (c.key === "abv_min") { sp.delete("abv_min"); sp.delete("abv_max"); }
        else if (c.key === "flavors" && c.flavor) {
          const remaining = filters.flavors.filter((v) => v !== c.flavor);
          if (remaining.length === 0) sp.delete("flavors");
          else sp.set("flavors", remaining.join(","));
        }
        else sp.delete(c.key);
        sp.delete("page");
        const qs = sp.toString();
        return (
          <Link
            key={`${c.key}-${c.flavor ?? i}`}
            href={`/whiskies${qs ? `?${qs}` : ""}`}
            className="inline-flex items-center gap-1.5 rounded-full border border-border bg-accent/40 px-3 py-1 text-xs text-foreground/80 transition-colors hover:border-foreground/40 hover:text-foreground"
          >
            {c.label} <span className="text-muted-foreground">×</span>
          </Link>
        );
      })}
    </div>
  );
}
