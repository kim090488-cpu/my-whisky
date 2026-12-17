import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database, ShelfTheme } from "@/types/database";
import type { ShelfBottle } from "@/app/[locale]/me/collection/shelf/_types";

export type PublicShelf = {
  id: string;
  name: string;
  theme: ShelfTheme;
  created_at: string;
  user: {
    id: string;
    username: string;
    display_name: string | null;
    avatar_url: string | null;
  };
  bottles: ShelfBottle[];
  totalCount: number;
};

const PREVIEW_BOTTLES_PER_SHELF = 8;

type ShelfRow = {
  id: string;
  name: string;
  theme: ShelfTheme;
  created_at: string;
  user_id: string;
};

type ItemRow = {
  id: string;
  bottling_id: string;
  status: ShelfBottle["status"];
  cutout_url: string | null;
  shelf_id: string;
  created_at: string;
};

type BottlingRow = {
  id: string | null;
  name: string | null;
  name_kr: string | null;
  distillery_name: string | null;
  distillery_name_kr: string | null;
  country: ShelfBottle["country"];
  label_image_url: string | null;
};

async function hydrate(
  supabase: SupabaseClient<Database>,
  shelves: ShelfRow[],
): Promise<PublicShelf[]> {
  if (shelves.length === 0) return [];
  const shelfIds = shelves.map((s) => s.id);
  const userIds = Array.from(new Set(shelves.map((s) => s.user_id)));

  const [itemsRes, profilesRes] = await Promise.all([
    supabase
      .from("collection_items")
      .select("id, bottling_id, status, cutout_url, shelf_id, created_at")
      .in("shelf_id", shelfIds)
      .order("created_at", { ascending: false }),
    supabase
      .from("profiles")
      .select("id, username, display_name, avatar_url")
      .in("id", userIds),
  ]);

  const items = (itemsRes.data ?? []) as ItemRow[];
  const bottlingIds = Array.from(
    new Set(
      items
        .map((it) => it.bottling_id)
        .filter((x): x is string => typeof x === "string"),
    ),
  );

  const bottlingMap = new Map<
    string,
    Omit<ShelfBottle, "itemId" | "status" | "bottlingId" | "cutout_url">
  >();
  if (bottlingIds.length > 0) {
    const { data: bottRows } = await supabase
      .from("bottling_card_stats")
      .select(
        "id, name, name_kr, distillery_name, distillery_name_kr, country, label_image_url",
      )
      .in("id", bottlingIds);
    for (const r of (bottRows ?? []) as BottlingRow[]) {
      if (!r.id || !r.name) continue;
      bottlingMap.set(r.id, {
        name: r.name,
        name_kr: r.name_kr,
        distillery_name: r.distillery_name,
        distillery_name_kr: r.distillery_name_kr,
        country: r.country,
        label_image_url: r.label_image_url,
      });
    }
  }

  const bottlesByShelf = new Map<string, ShelfBottle[]>();
  for (const it of items) {
    const b = bottlingMap.get(it.bottling_id);
    if (!b) continue;
    const list = bottlesByShelf.get(it.shelf_id) ?? [];
    list.push({
      itemId: it.id,
      bottlingId: it.bottling_id,
      status: it.status,
      cutout_url: it.cutout_url,
      ...b,
    });
    bottlesByShelf.set(it.shelf_id, list);
  }

  type Profile = {
    id: string;
    username: string;
    display_name: string | null;
    avatar_url: string | null;
  };
  const profilesById = new Map<string, Profile>();
  for (const p of ((profilesRes.data ?? []) as Profile[])) {
    profilesById.set(p.id, p);
  }

  const result: PublicShelf[] = [];
  for (const s of shelves) {
    const p = profilesById.get(s.user_id);
    if (!p) continue;
    const bottles = bottlesByShelf.get(s.id) ?? [];
    result.push({
      id: s.id,
      name: s.name,
      theme: s.theme,
      created_at: s.created_at,
      user: {
        id: p.id,
        username: p.username,
        display_name: p.display_name,
        avatar_url: p.avatar_url,
      },
      bottles: bottles.slice(0, PREVIEW_BOTTLES_PER_SHELF),
      totalCount: bottles.length,
    });
  }
  return result;
}

export type LoadRecentOptions = {
  limit?: number;
  sort?: "recent" | "popular";
  excludeEmpty?: boolean;
  excludeUserId?: string | null;
};

/** 공개 선반 탐색용: 최신순 혹은 보틀 많은 순. 기본 빈 shelf 제외. */
export async function loadRecentPublicShelves(
  supabase: SupabaseClient<Database>,
  opts: LoadRecentOptions = {},
): Promise<PublicShelf[]> {
  const limit = opts.limit ?? 12;
  const excludeEmpty = opts.excludeEmpty ?? true;
  const sort = opts.sort ?? "recent";

  // popular 모드면 보틀 많은 상위 shelf_id 를 먼저 뽑는다. 지금은 단순화:
  // 1) 공개 shelves 최근 limit*3 개 뽑고, hydrate 후 totalCount 로 재정렬·필터.
  // (아직 shelf 개수가 소규모이므로 OK. 나중에 view 로 최적화.)
  const pool = Math.max(limit * 3, 20);
  let q = supabase
    .from("collection_shelves")
    .select("id, name, theme, created_at, user_id")
    .eq("is_public", true)
    .order("created_at", { ascending: false })
    .limit(pool);
  if (opts.excludeUserId) q = q.neq("user_id", opts.excludeUserId);
  const { data: shelfRows } = await q;

  const shelves = (shelfRows ?? []) as ShelfRow[];
  const hydrated = await hydrate(supabase, shelves);

  const filtered = excludeEmpty
    ? hydrated.filter((s) => s.totalCount > 0)
    : hydrated;

  if (sort === "popular") {
    filtered.sort((a, b) => b.totalCount - a.totalCount);
  }

  return filtered.slice(0, limit);
}

export type LoadByBottlingOptions = {
  limit?: number;
  excludeUserId?: string | null;
};

/** 특정 보틀링을 보유한 공개 shelf. */
export async function loadShelvesHoldingBottling(
  supabase: SupabaseClient<Database>,
  bottlingId: string,
  opts: LoadByBottlingOptions = {},
): Promise<PublicShelf[]> {
  const limit = opts.limit ?? 4;

  // 1) 이 보틀을 가진 collection_items → shelf_id 수집 (not null)
  let itemsQ = supabase
    .from("collection_items")
    .select("shelf_id, user_id, created_at")
    .eq("bottling_id", bottlingId)
    .not("shelf_id", "is", null)
    .order("created_at", { ascending: false })
    .limit(limit * 6);
  if (opts.excludeUserId) itemsQ = itemsQ.neq("user_id", opts.excludeUserId);
  const { data: itemRows } = await itemsQ;

  const shelfIds: string[] = [];
  const seenShelf = new Set<string>();
  for (const r of (itemRows ?? []) as Array<{ shelf_id: string | null }>) {
    if (!r.shelf_id || seenShelf.has(r.shelf_id)) continue;
    seenShelf.add(r.shelf_id);
    shelfIds.push(r.shelf_id);
    if (shelfIds.length >= limit * 3) break;
  }
  if (shelfIds.length === 0) return [];

  // 2) 공개 shelf 만 필터
  const { data: shelfRows } = await supabase
    .from("collection_shelves")
    .select("id, name, theme, created_at, user_id")
    .in("id", shelfIds)
    .eq("is_public", true);

  const orderMap = new Map(shelfIds.map((id, idx) => [id, idx]));
  const shelves = ((shelfRows ?? []) as ShelfRow[]).sort(
    (a, b) => (orderMap.get(a.id) ?? 999) - (orderMap.get(b.id) ?? 999),
  );

  const hydrated = await hydrate(supabase, shelves);
  return hydrated.filter((s) => s.totalCount > 0).slice(0, limit);
}
