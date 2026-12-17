import Link from "next/link";
import type { Metadata } from "next";
import { createClient } from "@/lib/supabase/server";
import { loadRecentPublicShelves } from "@/lib/shelves/load-public-shelves";
import { PublicShelfCard } from "@/components/shelves/public-shelf-card";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "공개 선반장 · ds.whiskey",
  description:
    "다른 유저들이 공개한 위스키 선반장을 둘러보세요. 어떤 보틀을 모으는지, 어떤 테마로 꾸몄는지 구경하는 재미.",
  openGraph: {
    title: "공개 선반장 · ds.whiskey",
    description: "다른 유저들의 위스키 컬렉션을 테마별 선반으로 구경해보세요.",
  },
};

type SearchParams = Promise<{ sort?: string }>;
type Sort = "recent" | "popular";

const PAGE_LIMIT = 24;

export default async function PublicShelvesPage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  const sp = await searchParams;
  const sort: Sort = sp.sort === "popular" ? "popular" : "recent";

  const supabase = await createClient();
  const shelves = await loadRecentPublicShelves(supabase, {
    limit: PAGE_LIMIT,
    sort,
  });

  return (
    <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
      <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-serif text-3xl tracking-tight sm:text-4xl">
            공개 선반장
          </h1>
          <p className="mt-2 text-sm text-muted-foreground">
            다른 유저들의 위스키 컬렉션을 테마별 선반으로 구경해보세요.
          </p>
        </div>
        <Link
          href="/me/collection/shelf"
          className="shrink-0 rounded-md border border-border bg-card px-3 py-1.5 text-xs text-primary transition-colors hover:border-primary/60"
        >
          내 선반 만들기 →
        </Link>
      </div>

      <nav className="mb-6 flex flex-wrap items-center gap-1 text-xs">
        <span className="mr-1 text-muted-foreground">정렬</span>
        <SortChip href="/community/shelves" active={sort === "recent"} label="최신순" />
        <SortChip
          href="/community/shelves?sort=popular"
          active={sort === "popular"}
          label="보틀 많은 순"
        />
      </nav>

      {shelves.length === 0 ? (
        <div className="rounded-xl border border-border bg-card/40 p-16 text-center">
          <p className="text-sm text-muted-foreground">
            아직 공개된 선반이 없어요.
          </p>
          <Link
            href="/me/collection/shelf"
            className="mt-3 inline-block text-sm text-primary hover:underline"
          >
            내 선반을 처음으로 공개해보기 →
          </Link>
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-x-3 gap-y-6 sm:grid-cols-3 lg:grid-cols-4">
          {shelves.map((s) => (
            <PublicShelfCard key={s.id} shelf={s} />
          ))}
        </div>
      )}
    </main>
  );
}

function SortChip({
  href,
  active,
  label,
}: {
  href: string;
  active: boolean;
  label: string;
}) {
  return (
    <Link
      href={href}
      className={
        "shrink-0 rounded-full px-2.5 py-1 transition-colors " +
        (active
          ? "bg-foreground text-background"
          : "border border-border bg-card/40 text-foreground/70 hover:border-foreground/30 hover:bg-card")
      }
    >
      {label}
    </Link>
  );
}
