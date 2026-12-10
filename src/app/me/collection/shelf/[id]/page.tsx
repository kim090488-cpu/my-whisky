import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { Shelf } from "../_shelf";
import { SHELF_THEMES } from "@/lib/shelves/theme";
import type { ShelfBottle } from "../_types";
import type { ShelfTheme } from "@/types/database";

export const dynamic = "force-dynamic";

const BASE_SHELF_ID = "base";

type Params = Promise<{ id: string }>;

export async function generateMetadata({ params }: { params: Params }) {
  const { id } = await params;
  if (id === BASE_SHELF_ID) return { title: "기본 선반 · ds.whiskey" };

  const supabase = await createClient();
  const { data } = await supabase
    .from("collection_shelves")
    .select("name")
    .eq("id", id)
    .maybeSingle();
  return { title: `${data?.name ?? "선반"} · ds.whiskey` };
}

export default async function ShelfDetailPage({ params }: { params: Params }) {
  const { id } = await params;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect(`/login?next=/me/collection/shelf/${id}`);

  const isBase = id === BASE_SHELF_ID;
  let shelfName = "기본";
  let theme: ShelfTheme = "wood";

  if (!isBase) {
    const { data: shelf } = await supabase
      .from("collection_shelves")
      .select("id, name, theme, user_id")
      .eq("id", id)
      .maybeSingle();
    if (!shelf || shelf.user_id !== user.id) notFound();
    shelfName = shelf.name;
    theme = shelf.theme;
  }

  let itemsQ = supabase
    .from("collection_items")
    .select("id, bottling_id, status, cutout_url, created_at")
    .eq("user_id", user.id);
  if (isBase) itemsQ = itemsQ.is("shelf_id", null);
  else itemsQ = itemsQ.eq("shelf_id", id);
  const { data: items } = await itemsQ.order("created_at", { ascending: false });

  const ids = (items ?? []).map((it) => it.bottling_id).filter((x): x is string => typeof x === "string");
  const bottlingMap = new Map<string, Omit<ShelfBottle, "itemId" | "status" | "bottlingId" | "cutout_url">>();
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

  const bottles: ShelfBottle[] = [];
  for (const it of items ?? []) {
    if (!it.bottling_id) continue;
    const b = bottlingMap.get(it.bottling_id);
    if (!b) continue;
    bottles.push({
      itemId: it.id,
      bottlingId: it.bottling_id,
      status: it.status,
      cutout_url: it.cutout_url,
      ...b,
    });
  }

  const spec = SHELF_THEMES[theme];

  return (
    <main className="mx-auto max-w-5xl px-4 py-8">
      <Link href="/me/collection/shelf" className="text-sm text-muted-foreground hover:text-foreground">
        ← 선반 목록
      </Link>
      <div className="mt-3 flex items-start justify-between gap-4">
        <div>
          <h1 className="font-serif text-3xl tracking-tight">
            <span className="mr-2">{spec.emoji}</span>
            {shelfName}
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {spec.label} · {bottles.length}병
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <Link
            href={`/me/collection/add-photo?shelf_id=${id}`}
            className="rounded-md border border-border bg-card px-3 py-1.5 text-xs text-primary transition-colors hover:border-primary/60"
          >
            + 사진 올리기
          </Link>
          {!isBase && (
            <Link
              href={`/me/collection/shelf/${id}/edit`}
              className="rounded-md border border-border bg-card px-3 py-1.5 text-xs text-muted-foreground transition-colors hover:text-foreground"
            >
              편집
            </Link>
          )}
        </div>
      </div>

      <div className="mt-6">
        <Shelf
          bottles={bottles}
          theme={theme}
          emptyHref={`/me/collection/add-photo?shelf_id=${id}`}
          emptyLabel="📷 이 선반에 사진으로 올리기 →"
        />
      </div>
    </main>
  );
}
