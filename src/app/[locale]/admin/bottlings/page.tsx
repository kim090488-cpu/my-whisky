import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { Pagination } from "@/components/admin/pagination";
import { SortChips, type SortOption } from "@/components/admin/sort-chips";

export const dynamic = "force-dynamic";
export const metadata = { title: "보틀링 · my-whisky 관리" };

type SearchParams = Promise<{ q?: string; page?: string; sort?: string }>;

const PER_PAGE = 50;

const SORT_OPTIONS: SortOption[] = [
  { value: "newest", label: "최신순" },
  { value: "oldest", label: "오래된순" },
  { value: "name", label: "이름순" },
  { value: "age_desc", label: "연수 ↓" },
];

type SortKey = "newest" | "oldest" | "name" | "age_desc";

export default async function AdminBottlingsPage({ searchParams }: { searchParams: SearchParams }) {
  const sp = await searchParams;
  const rawQ = (sp.q ?? "").trim();
  const q = rawQ.replace(/[^\p{L}\p{N}\s]/gu, "").slice(0, 40);
  const page = Math.max(1, Number(sp.page ?? "1") || 1);
  const sort: SortKey = (SORT_OPTIONS.find((o) => o.value === sp.sort)?.value ?? "newest") as SortKey;
  const from = (page - 1) * PER_PAGE;
  const to = from + PER_PAGE - 1;

  const supabase = await createClient();

  const SELECT = "id, name, name_kr, age_years, abv, bottler, bottler_name, created_at, created_by, distillery_id";
  let query =
    sort === "oldest"
      ? supabase.from("bottlings").select(SELECT, { count: "exact" })
          .order("created_at", { ascending: true }).range(from, to)
      : sort === "name"
      ? supabase.from("bottlings").select(SELECT, { count: "exact" })
          .order("name", { ascending: true }).range(from, to)
      : sort === "age_desc"
      ? supabase.from("bottlings").select(SELECT, { count: "exact" })
          .order("age_years", { ascending: false, nullsFirst: false }).range(from, to)
      : supabase.from("bottlings").select(SELECT, { count: "exact" })
          .order("created_at", { ascending: false }).range(from, to);
  if (q) query = query.or(`name.ilike.%${q}%,name_kr.ilike.%${q}%`);

  const { data: rows, count } = await query;
  const total = count ?? rows?.length ?? 0;

  const creatorIds = Array.from(
    new Set((rows ?? []).map((r) => r.created_by).filter((v): v is string => !!v)),
  );
  const creatorsById = new Map<string, { username: string; display_name: string | null }>();
  if (creatorIds.length > 0) {
    const { data: profs } = await supabase
      .from("profiles")
      .select("id, username, display_name")
      .in("id", creatorIds);
    for (const p of profs ?? []) creatorsById.set(p.id, p);
  }

  const distilleryIds = Array.from(new Set((rows ?? []).map((r) => r.distillery_id)));
  const distById = new Map<string, { name: string; name_kr: string | null }>();
  if (distilleryIds.length > 0) {
    const { data: dists } = await supabase
      .from("distilleries")
      .select("id, name, name_kr")
      .in("id", distilleryIds);
    for (const d of dists ?? []) distById.set(d.id, { name: d.name, name_kr: d.name_kr });
  }

  return (
    <main className="mx-auto max-w-4xl px-4 py-8">
      <h1 className="text-2xl font-semibold">보틀링</h1>
      <p className="mt-1 text-sm text-neutral-500">최근 등록 순</p>

      <form className="mt-6 flex gap-2">
        <input
          name="q"
          defaultValue={q}
          placeholder="이름 검색"
          className="flex-1 rounded-md border border-neutral-800 bg-neutral-900 px-3 py-2 text-sm focus:border-amber-400 focus:outline-none"
        />
        <button className="rounded-md border border-neutral-700 px-4 py-2 text-sm hover:border-neutral-500">
          검색
        </button>
      </form>

      <SortChips
        basePath="/admin/bottlings"
        options={SORT_OPTIONS}
        current={sort}
        searchParams={{ q }}
      />

      <ul className="mt-6 space-y-2">
        {(rows ?? []).map((b) => {
          const creator = b.created_by ? creatorsById.get(b.created_by) : null;
          const dist = distById.get(b.distillery_id);
          const distName = dist?.name_kr ?? dist?.name ?? "—";
          const displayName = b.name_kr ?? b.name;
          return (
            <li key={b.id} className="rounded-lg border border-neutral-800 bg-neutral-900/40 p-4">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0 flex-1">
                  <Link href={`/whiskies/${b.id}`} className="font-medium hover:text-amber-300">
                    {displayName}
                  </Link>
                  {b.name_kr && <span className="ml-2 text-xs text-neutral-500">{b.name}</span>}
                  <div className="mt-1 flex flex-wrap gap-x-3 gap-y-0.5 text-xs text-neutral-500">
                    <span>{distName}</span>
                    {b.age_years != null && <span>{b.age_years}년</span>}
                    {b.abv != null && <span>{b.abv}%</span>}
                    <span>
                      {b.bottler}
                      {b.bottler_name ? ` · ${b.bottler_name}` : ""}
                    </span>
                    <span>{new Date(b.created_at).toISOString().slice(0, 10)}</span>
                    {creator && (
                      <span>
                        작성:{" "}
                        <Link href={`/profile/${creator.username}`} className="hover:text-amber-300">
                          {creator.display_name ?? creator.username}
                        </Link>
                      </span>
                    )}
                  </div>
                </div>
                <Link
                  href={`/whiskies/${b.id}`}
                  className="shrink-0 rounded-md border border-neutral-700 px-3 py-1.5 text-xs text-neutral-300 hover:border-amber-500 hover:text-amber-200"
                >
                  상세 →
                </Link>
              </div>
            </li>
          );
        })}
        {(!rows || rows.length === 0) && (
          <li className="rounded-md border border-neutral-800 bg-neutral-900/40 p-8 text-center text-sm text-neutral-500">
            검색 결과 없음
          </li>
        )}
      </ul>

      <Pagination
        basePath="/admin/bottlings"
        page={page}
        perPage={PER_PAGE}
        total={total}
        searchParams={{ q, sort: sort === "newest" ? undefined : sort }}
      />
    </main>
  );
}
