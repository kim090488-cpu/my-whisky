import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import {
  hideTasting as _hideTasting,
  unhideTasting as _unhideTasting,
} from "@/lib/admin/actions";
import { Pagination } from "@/components/admin/pagination";
import { SortChips, type SortOption } from "@/components/admin/sort-chips";

type FormAction = (fd: FormData) => Promise<void>;
const hideTasting = _hideTasting as unknown as FormAction;
const unhideTasting = _unhideTasting as unknown as FormAction;

export const dynamic = "force-dynamic";
export const metadata = { title: "노트 · my-whisky 관리" };

type SearchParams = Promise<{ hidden?: string; page?: string; sort?: string }>;

const PER_PAGE = 50;

const SORT_OPTIONS: SortOption[] = [
  { value: "newest", label: "최신순" },
  { value: "oldest", label: "오래된순" },
  { value: "score_desc", label: "점수 ↓" },
  { value: "score_asc", label: "점수 ↑" },
];

type SortKey = "newest" | "oldest" | "score_desc" | "score_asc";

export default async function AdminTastingsPage({ searchParams }: { searchParams: SearchParams }) {
  const sp = await searchParams;
  const onlyHidden = sp.hidden === "1";
  const page = Math.max(1, Number(sp.page ?? "1") || 1);
  const sort: SortKey = (SORT_OPTIONS.find((o) => o.value === sp.sort)?.value ?? "newest") as SortKey;
  const from = (page - 1) * PER_PAGE;
  const to = from + PER_PAGE - 1;

  const supabase = await createClient();

  const SELECT = "id, user_id, bottling_id, score, notes, visibility, created_at, hidden_at, hidden_reason";
  let query =
    sort === "oldest"
      ? supabase.from("tastings").select(SELECT, { count: "exact" })
          .order("created_at", { ascending: true }).range(from, to)
      : sort === "score_desc"
      ? supabase.from("tastings").select(SELECT, { count: "exact" })
          .order("score", { ascending: false, nullsFirst: false }).range(from, to)
      : sort === "score_asc"
      ? supabase.from("tastings").select(SELECT, { count: "exact" })
          .order("score", { ascending: true, nullsFirst: false }).range(from, to)
      : supabase.from("tastings").select(SELECT, { count: "exact" })
          .order("created_at", { ascending: false }).range(from, to);
  if (onlyHidden) query = query.not("hidden_at", "is", null);

  const { data: rows, count } = await query;
  const total = count ?? rows?.length ?? 0;

  const userIds = Array.from(new Set((rows ?? []).map((r) => r.user_id)));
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
      <h1 className="text-2xl font-semibold">테이스팅 노트</h1>
      <p className="mt-1 text-sm text-neutral-500">최근 작성 순</p>

      <div className="mt-6 flex gap-2">
        <Link
          href={onlyHidden ? "/admin/tastings" : "/admin/tastings?hidden=1"}
          className={
            "rounded-md border px-4 py-2 text-sm " +
            (onlyHidden
              ? "border-amber-500 bg-amber-400/10 text-amber-200"
              : "border-neutral-700 text-neutral-300 hover:border-neutral-500")
          }
        >
          숨김 처리된 노트만
        </Link>
      </div>

      <SortChips
        basePath="/admin/tastings"
        options={SORT_OPTIONS}
        current={sort}
        searchParams={{ hidden: onlyHidden ? "1" : undefined }}
      />

      <ul className="mt-6 space-y-2">
        {(rows ?? []).map((t) => {
          const user = usersById.get(t.user_id);
          const bottling = bottlingsById.get(t.bottling_id);
          const bottlingName = bottling?.name_kr ?? bottling?.name ?? "—";
          const isHidden = !!t.hidden_at;
          return (
            <li
              key={t.id}
              className={
                "rounded-lg border p-4 " +
                (isHidden
                  ? "border-red-900/50 bg-red-950/20"
                  : "border-neutral-800 bg-neutral-900/40")
              }
            >
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-baseline gap-2">
                    <Link href={`/tastings/${t.id}`} className="font-medium hover:text-amber-300">
                      {bottlingName}
                    </Link>
                    {t.score != null && (
                      <span className="text-sm text-amber-300">{t.score.toFixed(1)}</span>
                    )}
                    <span className="rounded bg-neutral-800 px-1.5 py-0.5 text-[10px] text-neutral-400">
                      {t.visibility}
                    </span>
                    {isHidden && (
                      <span className="rounded bg-red-900/40 px-1.5 py-0.5 text-[10px] text-red-300">
                        숨김
                      </span>
                    )}
                  </div>
                  <div className="mt-1 flex flex-wrap gap-x-3 gap-y-0.5 text-xs text-neutral-500">
                    {user && (
                      <Link href={`/profile/${user.username}`} className="hover:text-amber-300">
                        @{user.username}
                      </Link>
                    )}
                    <span>{new Date(t.created_at).toISOString().slice(0, 10)}</span>
                  </div>
                  {t.notes && (
                    <p className="mt-2 line-clamp-2 text-xs text-neutral-400">{t.notes}</p>
                  )}
                  {isHidden && t.hidden_reason && (
                    <p className="mt-1 text-xs text-red-300">사유: {t.hidden_reason}</p>
                  )}
                </div>
                <Link
                  href={`/tastings/${t.id}`}
                  className="shrink-0 rounded-md border border-neutral-700 px-3 py-1.5 text-xs text-neutral-300 hover:border-amber-500 hover:text-amber-200"
                >
                  상세 →
                </Link>
              </div>

              <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-neutral-800 pt-3 text-xs">
                {isHidden ? (
                  <form action={unhideTasting} className="inline">
                    <input type="hidden" name="tasting_id" value={t.id} />
                    <button className="rounded-md border border-emerald-700/50 px-2.5 py-1 text-emerald-300 hover:border-emerald-500">
                      복구
                    </button>
                  </form>
                ) : (
                  <form action={hideTasting} className="inline-flex items-center gap-1">
                    <input type="hidden" name="tasting_id" value={t.id} />
                    <input
                      name="reason"
                      placeholder="사유 (선택)"
                      maxLength={200}
                      className="w-40 rounded border border-neutral-800 bg-neutral-950 px-2 py-1 text-[11px]"
                    />
                    <button className="rounded-md border border-red-700/50 px-2.5 py-1 text-red-300 hover:border-red-500">
                      숨김
                    </button>
                  </form>
                )}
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
        basePath="/admin/tastings"
        page={page}
        perPage={PER_PAGE}
        total={total}
        searchParams={{
          hidden: onlyHidden ? "1" : undefined,
          sort: sort === "newest" ? undefined : sort,
        }}
      />
    </main>
  );
}
