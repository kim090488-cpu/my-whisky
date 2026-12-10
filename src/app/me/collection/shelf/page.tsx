import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { Shelf, FinishedSection, WishlistSection } from "./_shelf";
import type { CollectionStatus, WhiskyCountry } from "@/types/database";

export const dynamic = "force-dynamic";
export const metadata = { title: "내 선반장 · ds.whiskey" };

export type ShelfBottle = {
  itemId: string;
  bottlingId: string;
  status: CollectionStatus;
  name: string;
  name_kr: string | null;
  distillery_name: string | null;
  distillery_name_kr: string | null;
  country: WhiskyCountry | null;
  label_image_url: string | null;
};

export default async function CollectionShelfPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login?next=/me/collection/shelf");

  const { data: items } = await supabase
    .from("collection_items")
    .select("id, bottling_id, status, created_at")
    .eq("user_id", user.id)
    .order("created_at", { ascending: false });

  const ids = (items ?? []).map((it) => it.bottling_id).filter((x): x is string => typeof x === "string");
  const bottlingMap = new Map<string, Omit<ShelfBottle, "itemId" | "status" | "bottlingId">>();
  if (ids.length > 0) {
    const { data: rows } = await supabase
      .from("bottling_card_stats")
      .select("id, name, name_kr, distillery_name, distillery_name_kr, country, label_image_url")
      .in("id", ids);
    (rows ?? []).forEach((r) => {
      if (!r.id || !r.name) return;
      bottlingMap.set(r.id, {
        name: r.name,
        name_kr: r.name_kr,
        distillery_name: r.distillery_name,
        distillery_name_kr: r.distillery_name_kr,
        country: r.country,
        label_image_url: r.label_image_url,
      });
    });
  }

  const owned: ShelfBottle[] = [];
  const opened: ShelfBottle[] = [];
  const finished: ShelfBottle[] = [];
  const wishlist: ShelfBottle[] = [];
  for (const it of items ?? []) {
    if (!it.bottling_id) continue;
    const b = bottlingMap.get(it.bottling_id);
    if (!b) continue;
    const bottle: ShelfBottle = {
      itemId: it.id,
      bottlingId: it.bottling_id,
      status: it.status,
      ...b,
    };
    if (it.status === "owned") owned.push(bottle);
    else if (it.status === "opened") opened.push(bottle);
    else if (it.status === "finished") finished.push(bottle);
    else if (it.status === "wishlist") wishlist.push(bottle);
  }

  const shelfBottles = [...opened, ...owned]; // opened 먼저 (지금 마시는 것)
  const total = owned.length + opened.length + finished.length + wishlist.length;

  return (
    <main className="mx-auto max-w-5xl px-4 py-8">
      <div className="mb-6 flex items-start justify-between gap-4">
        <div>
          <Link href="/me" className="text-sm text-muted-foreground hover:text-foreground">
            ← 내 페이지
          </Link>
          <h1 className="mt-2 font-serif text-3xl tracking-tight">내 선반장</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            총 {total}병 · 소장 {owned.length} · 개봉 {opened.length} · 비움 {finished.length} · 위시 {wishlist.length}
          </p>
        </div>
        <Link
          href="/me/collection"
          className="shrink-0 rounded-md border border-border bg-card px-3 py-1.5 text-xs text-muted-foreground transition-colors hover:border-primary/60 hover:text-foreground"
        >
          리스트 보기
        </Link>
      </div>

      {total === 0 ? (
        <div className="rounded-xl border border-border bg-card/40 p-16 text-center">
          <p className="text-sm text-muted-foreground">선반장이 비어있어요.</p>
          <Link
            href="/whiskies"
            className="mt-5 inline-flex items-center gap-1.5 rounded-md border border-border bg-background px-4 py-2 text-sm text-primary hover:border-primary/60"
          >
            카탈로그에서 보틀 추가
          </Link>
        </div>
      ) : (
        <div className="space-y-8">
          {shelfBottles.length > 0 && <Shelf bottles={shelfBottles} />}
          {finished.length > 0 && <FinishedSection bottles={finished} />}
          {wishlist.length > 0 && <WishlistSection bottles={wishlist} />}
        </div>
      )}
    </main>
  );
}
