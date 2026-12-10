import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

// GET /api/search?q=<term>&limit=6
//   증류소·보틀링 통합 빠른 검색. 자동완성용.
//   증류소 매칭 시 각 증류소에 top N 보틀링 라인업(썸네일·중간가 포함) 동봉.
export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  // 길이 상한 60자 — 긴 wildcard 페이로드 반복 호출로 DB fan-out DoS 차단.
  const q = (searchParams.get("q") ?? "").trim().slice(0, 60);
  const limit = Math.min(10, Math.max(1, Number(searchParams.get("limit")) || 6));

  if (q.length < 1) {
    return NextResponse.json({ distilleries: [], bottlings: [], users: [] });
  }

  // 사용자가 % _ 같은 LIKE wildcard를 직접 넣어도 escape (literal로 처리)
  const safe = q.replace(/[%_\\]/g, (m) => `\\${m}`);

  const supabase = await createClient();
  // 유저 열거 방어: users 검색은 로그인 필수. distilleries/bottlings는 unauth OK.
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const [distilleriesRes, bottlingsRes, usersRes] = await Promise.all([
    supabase
      .from("distilleries")
      .select("id, name, name_kr, country, region")
      .or(`name.ilike.%${safe}%,name_kr.ilike.%${safe}%`)
      .order("name")
      .limit(limit),
    supabase
      .from("bottling_card_stats")
      .select("id, name, name_kr, age_years, abv, distillery_name, distillery_name_kr, country, region, avg_score, tasting_count")
      // 보틀링 이름 + 증류소 이름 (한/영) 통합 매칭
      // 예: "맥캘란" 쳐도 Macallan 증류소의 모든 보틀링 나옴
      .or(
        `name.ilike.%${safe}%,name_kr.ilike.%${safe}%,distillery_name.ilike.%${safe}%,distillery_name_kr.ilike.%${safe}%`,
      )
      .order("tasting_count", { ascending: false })
      .order("name")
      .limit(limit),
    user
      ? supabase
          .from("profiles")
          .select("id, username, display_name, avatar_url, follower_count")
          .or(`username.ilike.%${safe}%,display_name.ilike.%${safe}%`)
          .order("follower_count", { ascending: false })
          .limit(limit)
      : Promise.resolve({ data: [] as never[] }),
  ]);

  const distilleries = distilleriesRes.data ?? [];

  // ── 증류소별 라인업: top 5 보틀링 + 중간가 ──
  let distilleriesWithLineup: Array<
    (typeof distilleries)[number] & {
      bottling_count: number;
      lineup: Array<{
        id: string;
        name: string | null;
        name_kr: string | null;
        age_years: number | null;
        abv: number | null;
        cask_type: string | null;
        label_image_url: string | null;
        avg_score: number | null;
        tasting_count: number | null;
        median_price_krw: number | null;
      }>;
    }
  > = distilleries.map((d) => ({ ...d, bottling_count: 0, lineup: [] }));

  if (distilleries.length > 0) {
    const distIds = distilleries.map((d) => d.id).filter((x): x is string => typeof x === "string");

    // 증류소 N개 × top 5 보틀링 fetch. limit=6이면 최대 30행.
    const perDist = 5;
    const lineupPromises = distIds.map((did) =>
      supabase
        .from("bottling_card_stats")
        .select(
          "id, distillery_id, name, name_kr, age_years, abv, cask_type, label_image_url, avg_score, tasting_count",
          { count: "exact" },
        )
        .eq("distillery_id", did)
        .order("tasting_count", { ascending: false, nullsFirst: false })
        .order("age_years", { ascending: true, nullsFirst: false })
        .limit(perDist),
    );
    const lineupResults = await Promise.all(lineupPromises);

    // 모든 bottling_id 수집 → 중간가 bulk fetch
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

    distilleriesWithLineup = distilleries.map((d, idx) => {
      const r = lineupResults[idx];
      const lineup = (r?.data ?? []).map((b) => ({
        id: b.id as string,
        name: b.name,
        name_kr: b.name_kr,
        age_years: b.age_years,
        abv: b.abv,
        cask_type: b.cask_type,
        label_image_url: b.label_image_url,
        avg_score: b.avg_score,
        tasting_count: b.tasting_count,
        median_price_krw: b.id ? (priceMap.get(b.id) ?? null) : null,
      }));
      return { ...d, bottling_count: r?.count ?? lineup.length, lineup };
    });
  }

  return NextResponse.json(
    {
      distilleries: distilleriesWithLineup,
      bottlings: bottlingsRes.data ?? [],
      users: usersRes.data ?? [],
    },
    {
      headers: {
        // 짧은 캐시 (브라우저만). 사용자 RLS 다르니 CDN 캐시 X.
        "Cache-Control": "private, max-age=10",
      },
    },
  );
}
