import Link from "next/link";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Plus } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { createClient } from "@/lib/supabase/server";
import { ShelfThumbnail } from "./_shelf";
import type { ShelfBottle } from "./_types";
import type { ShelfTheme } from "@/types/database";

export const dynamic = "force-dynamic";
export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "collection" });
  return { title: t("metaTitleShelves") };
}

const BASE_SHELF_ID = "base"; // shelf_id=null 아이템 가상 묶음

type ShelfRow = {
  id: string; // 가상 "base" 또는 uuid
  name: string;
  theme: ShelfTheme;
  bottles: ShelfBottle[];
  count: number;
  isPublic: boolean | null; // "base" 는 null(뱃지 안 표시), 유저 shelf 는 true/false
};

export default async function CollectionShelvesPage() {
  const t = await getTranslations("collection");
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login?next=/me/collection/shelf");

  const [shelvesRes, itemsRes] = await Promise.all([
    supabase
      .from("collection_shelves")
      .select("id, name, theme, is_public, sort_order, created_at")
      .eq("user_id", user.id)
      .order("sort_order")
      .order("created_at"),
    supabase
      .from("collection_items")
      .select("id, bottling_id, status, cutout_url, shelf_id, created_at")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false }),
  ]);

  const userShelves = shelvesRes.data ?? [];
  const items = itemsRes.data ?? [];

  // bottling_card_stats bulk fetch
  const ids = items.map((it) => it.bottling_id).filter((x): x is string => typeof x === "string");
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

  // shelf_id별 그룹핑 + bottling 정보 조합
  const byShelf = new Map<string, ShelfBottle[]>();
  for (const it of items) {
    if (!it.bottling_id) continue;
    const b = bottlingMap.get(it.bottling_id);
    if (!b) continue;
    const bottle: ShelfBottle = {
      itemId: it.id,
      bottlingId: it.bottling_id,
      status: it.status,
      cutout_url: it.cutout_url,
      ...b,
    };
    const key = it.shelf_id ?? BASE_SHELF_ID;
    const list = byShelf.get(key) ?? [];
    list.push(bottle);
    byShelf.set(key, list);
  }

  const shelves: ShelfRow[] = [];

  // "기본" 선반 — shelf_id=null 아이템이 있거나, 유저가 shelf 하나도 없으면 항상 표시
  const baseBottles = byShelf.get(BASE_SHELF_ID) ?? [];
  if (baseBottles.length > 0 || userShelves.length === 0) {
    shelves.push({
      id: BASE_SHELF_ID,
      name: t("shelvesList.baseName"),
      theme: "wood",
      bottles: baseBottles,
      count: baseBottles.length,
      isPublic: null,
    });
  }

  // 유저 생성 선반
  for (const s of userShelves) {
    const b = byShelf.get(s.id) ?? [];
    shelves.push({
      id: s.id,
      name: s.name,
      theme: s.theme,
      bottles: b,
      count: b.length,
      isPublic: s.is_public ?? false,
    });
  }

  return (
    <main className="mx-auto max-w-5xl px-4 py-8">
      <Link href="/me" className="text-sm text-muted-foreground hover:text-foreground">
        {t("shelvesList.backToMe")}
      </Link>
      <div className="mt-3 flex items-start justify-between gap-4">
        <div>
          <h1 className="font-serif text-3xl tracking-tight">{t("shelvesList.heading")}</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {t("shelvesList.summary", { shelves: shelves.length, bottles: items.length })}
          </p>
        </div>
        <Link
          href="/me/collection"
          className="shrink-0 rounded-md border border-border bg-card px-3 py-1.5 text-xs text-muted-foreground transition-colors hover:border-primary/60 hover:text-foreground"
        >
          {t("shelvesList.viewList")}
        </Link>
      </div>

      <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
        {shelves.map((s) => (
          <ShelfThumbnail
            key={s.id}
            bottles={s.bottles.slice(0, 8)}
            theme={s.theme}
            name={s.name}
            count={s.count}
            href={`/me/collection/shelf/${s.id}`}
            isPublic={s.isPublic}
          />
        ))}
        <Link
          href="/me/collection/shelf/new"
          className="group flex flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-border bg-card/20 p-6 text-center text-muted-foreground transition-colors hover:border-primary/60 hover:text-primary"
        >
          <div className="rounded-full border border-current p-2">
            <Plus className="size-5" />
          </div>
          <div className="text-xs">{t("shelvesList.createNew")}</div>
        </Link>
      </div>
    </main>
  );
}
