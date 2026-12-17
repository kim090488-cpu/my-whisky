import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { PRICE_SOURCE_LABEL, formatPrice } from "@/lib/format";
import { Pagination } from "@/components/admin/pagination";
import { SortChips, type SortOption } from "@/components/admin/sort-chips";
import type { PriceSource } from "@/types/database";

export const dynamic = "force-dynamic";
export const metadata = { title: "시세 제보 · my-whisky 관리" };

type SearchParams = Promise<{ page?: string; sort?: string }>;

const PER_PAGE = 50;

const SORT_OPTIONS: SortOption[] = [
  { value: "newest", label: "최신순" },
  { value: "oldest", label: "오래된순" },
  { value: "price_desc", label: "가격 ↓" },
  { value: "price_asc", label: "가격 ↑" },
];

type SortKey = "newest" | "oldest" | "price_desc" | "price_asc";

export default async function AdminPricesPage({ searchParams }: { searchParams: SearchParams }) {
  const sp = await searchParams;
  const page = Math.max(1, Number(sp.page ?? "1") || 1);
  const sort: SortKey = (SORT_OPTIONS.find((o) => o.value === sp.sort)?.value ?? "newest") as SortKey;
  const from = (page - 1) * PER_PAGE;
  const to = from + PER_PAGE - 1;

  const supabase = await createClient();

  const SELECT = "id, bottling_id, user_id, price, currency, source, source_url, place, recorded_at, created_at";
  const query =
    sort === "oldest"
      ? supabase.from("price_records").select(SELECT, { count: "exact" })
          .order("created_at", { ascending: true }).range(from, to)
      : sort === "price_desc"
      ? supabase.from("price_records").select(SELECT, { count: "exact" })
          .order("price", { ascending: false, nullsFirst: false }).range(from, to)
      : sort === "price_asc"
      ? supabase.from("price_records").select(SELECT, { count: "exact" })
          .order("price", { ascending: true, nullsFirst: false }).range(from, to)
      : supabase.from("price_records").select(SELECT, { count: "exact" })
          .order("created_at", { ascending: false }).range(from, to);

  const { data: rows, count } = await query;
  const total = count ?? rows?.length ?? 0;

  const userIds = Array.from(
    new Set((rows ?? []).map((r) => r.user_id).filter((v): v is string => !!v)),
  );
  const usersById = new Map<string, { username: string; display_name: string | null }>();
  if (userIds.length > 0) {
    const { data: profs } = await supabase
      .from("profiles")
      .select("id, username, display_name")
      .in("id", userIds);
    for (const p of profs ?? []) usersById.set(p.id, p);
  }

  const bottlingIds = Array.from(new Set((rows ?? []).map((r) => r.bottling_id)));
  const bottlingsById = new Map<string, { name: string; name_kr: string | null }>();
  if (bottlingIds.length > 0) {
    const { data: bs } = await supabase
      .from("bottlings")
      .select("id, name, name_kr")
      .in("id", bottlingIds);
    for (const b of bs ?? []) bottlingsById.set(b.id, { name: b.name, name_kr: b.name_kr });
  }

  return (
    <main className="mx-auto max-w-4xl px-4 py-8">
      <h1 className="text-2xl font-semibold">시세 제보</h1>
      <p className="mt-1 text-sm text-neutral-500">최근 제보 순</p>

      <SortChips
        basePath="/admin/prices"
        options={SORT_OPTIONS}
        current={sort}
      />

      <ul className="mt-6 space-y-2">
        {(rows ?? []).map((r) => {
          const user = r.user_id ? usersById.get(r.user_id) : null;
          const bottling = bottlingsById.get(r.bottling_id);
          const bottlingName = bottling?.name_kr ?? bottling?.name ?? "—";
          return (
            <li key={r.id} className="rounded-lg border border-neutral-800 bg-neutral-900/40 p-4">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0 flex-1">
                  <Link href={`/whiskies/${r.bottling_id}`} className="font-medium hover:text-amber-300">
                    {bottlingName}
                  </Link>
                  <div className="mt-1 flex flex-wrap gap-x-3 gap-y-0.5 text-xs text-neutral-500">
                    <span className="font-medium text-neutral-200 tabular-nums">
                      {r.price !== null
                        ? formatPrice(Number(r.price), r.currency)
                        : "가격 미제보"}
                    </span>
                    <span className="rounded bg-neutral-800 px-1.5 py-0.5 text-[10px] text-neutral-400">
                      {PRICE_SOURCE_LABEL[r.source as PriceSource]}
                    </span>
                    {r.place && <span>{r.place}</span>}
                    <span>{r.recorded_at}</span>
                    {user && (
                      <span>
                        제보:{" "}
                        <Link href={`/profile/${user.username}`} className="hover:text-amber-300">
                          {user.display_name ?? user.username}
                        </Link>
                      </span>
                    )}
                  </div>
                  {r.source_url && (
                    <a
                      href={r.source_url}
                      target="_blank"
                      rel="noopener"
                      className="mt-1 inline-block text-xs text-amber-300 hover:underline"
                    >
                      출처 링크 ↗
                    </a>
                  )}
                </div>
                <Link
                  href={`/whiskies/${r.bottling_id}`}
                  className="shrink-0 rounded-md border border-neutral-700 px-3 py-1.5 text-xs text-neutral-300 hover:border-amber-500 hover:text-amber-200"
                >
                  보틀링 →
                </Link>
              </div>
            </li>
          );
        })}
        {(!rows || rows.length === 0) && (
          <li className="rounded-md border border-neutral-800 bg-neutral-900/40 p-8 text-center text-sm text-neutral-500">
            결과 없음
          </li>
        )}
      </ul>

      <Pagination
        basePath="/admin/prices"
        page={page}
        perPage={PER_PAGE}
        total={total}
        searchParams={{ sort: sort === "newest" ? undefined : sort }}
      />
    </main>
  );
}
