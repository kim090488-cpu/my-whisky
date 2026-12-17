import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { createClient } from "@/lib/supabase/server";
import { ShelfThumbnail } from "@/app/[locale]/me/collection/shelf/_shelf";
import type { ShelfBottle } from "@/app/[locale]/me/collection/shelf/_types";
import type { ShelfTheme } from "@/types/database";

export async function ShelfPreview({
  profileId,
  username,
  isSelf,
}: {
  profileId: string;
  username: string;
  isSelf: boolean;
}) {
  const t = await getTranslations("profile.shelfPreview");
  const supabase = await createClient();

  let shelvesQ = supabase
    .from("collection_shelves")
    .select("id, name, theme, is_public")
    .eq("user_id", profileId);
  if (!isSelf) shelvesQ = shelvesQ.eq("is_public", true);
  const { data: shelves } = await shelvesQ.order("sort_order").order("created_at").limit(4);

  if (!shelves || shelves.length === 0) return null;

  // 각 shelf의 보틀 미리보기 (상위 8개)
  const shelfIds = shelves.map((s) => s.id);
  const { data: items } = await supabase
    .from("collection_items")
    .select("id, bottling_id, status, cutout_url, shelf_id, created_at")
    .in("shelf_id", shelfIds)
    .order("created_at", { ascending: false });

  const ids = (items ?? [])
    .map((it) => it.bottling_id)
    .filter((x): x is string => typeof x === "string");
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

  const bottlesByShelf = new Map<string, ShelfBottle[]>();
  for (const it of items ?? []) {
    if (!it.bottling_id || !it.shelf_id) continue;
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

  const totalBottles = Array.from(bottlesByShelf.values()).reduce((s, b) => s + b.length, 0);
  if (totalBottles === 0 && !isSelf) return null;

  return (
    <section className="mb-8">
      <div className="mb-3 flex items-baseline justify-between gap-3">
        <h2 className="font-serif text-lg">
          {t("heading")} <span className="text-sm text-muted-foreground">{t("bottlesCount", { count: totalBottles })}</span>
        </h2>
        <Link
          href={`/profile/${username}/shelf`}
          className="text-xs text-primary hover:underline"
        >
          {t("viewAll")}
        </Link>
      </div>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
        {shelves.map((s) => (
          <ShelfThumbnail
            key={s.id}
            bottles={(bottlesByShelf.get(s.id) ?? []).slice(0, 8)}
            theme={s.theme as ShelfTheme}
            name={s.name}
            count={(bottlesByShelf.get(s.id) ?? []).length}
            href={`/profile/${username}/shelf/${s.id}`}
          />
        ))}
      </div>
    </section>
  );
}
