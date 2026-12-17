import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { createClient } from "@/lib/supabase/server";
import { ShelfThumbnail } from "@/app/[locale]/me/collection/shelf/_shelf";
import type { ShelfBottle } from "@/app/[locale]/me/collection/shelf/_types";
import type { ShelfTheme } from "@/types/database";

export const dynamic = "force-dynamic";

type Params = Promise<{ username: string; locale: string }>;

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { username, locale } = await params;
  const t = await getTranslations({ locale, namespace: "profile.shelfList" });
  const supabase = await createClient();
  const { data: profile } = await supabase
    .from("profiles")
    .select("display_name, username")
    .eq("username", decodeURIComponent(username).toLowerCase())
    .maybeSingle();
  if (!profile) return { title: t("notFoundTitle") };
  const name = profile.display_name || `@${profile.username}`;
  const title = t("metaTitle", { name });
  return {
    title,
    description: t("metaDesc", { name }),
    openGraph: { title, description: t("metaOgDesc", { name }) },
  };
}

export default async function PublicShelvesPage({ params }: { params: Params }) {
  const t = await getTranslations("profile.shelfList");
  const { username: usernameRaw } = await params;
  const username = decodeURIComponent(usernameRaw).toLowerCase();
  const supabase = await createClient();

  const { data: profile } = await supabase
    .from("profiles")
    .select("id, username, display_name, avatar_url")
    .eq("username", username)
    .maybeSingle();
  if (!profile) notFound();

  const {
    data: { user },
  } = await supabase.auth.getUser();
  const isSelf = user?.id === profile.id;

  // 공개 shelves만 (본인이면 비공개도 — 메모 확장 가능)
  let shelvesQ = supabase
    .from("collection_shelves")
    .select("id, name, theme, is_public, sort_order, created_at")
    .eq("user_id", profile.id);
  if (!isSelf) shelvesQ = shelvesQ.eq("is_public", true);
  const { data: shelves } = await shelvesQ.order("sort_order").order("created_at");

  const userShelves = shelves ?? [];

  // shelf별 보틀 미리보기
  const shelfIds = userShelves.map((s) => s.id);
  const bottlesByShelf = new Map<string, ShelfBottle[]>();

  if (shelfIds.length > 0) {
    const { data: items } = await supabase
      .from("collection_items")
      .select("id, bottling_id, status, cutout_url, shelf_id, created_at")
      .in("shelf_id", shelfIds)
      .order("created_at", { ascending: false });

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

    for (const it of items ?? []) {
      if (!it.bottling_id || !it.shelf_id) continue;
      const b = bottlingMap.get(it.bottling_id);
      if (!b) continue;
      const bottle: ShelfBottle = {
        itemId: it.id,
        bottlingId: it.bottling_id,
        status: it.status,
        cutout_url: it.cutout_url,
        ...b,
      };
      const list = bottlesByShelf.get(it.shelf_id) ?? [];
      list.push(bottle);
      bottlesByShelf.set(it.shelf_id, list);
    }
  }

  const totalBottles = Array.from(bottlesByShelf.values()).reduce((s, b) => s + b.length, 0);
  const displayName = profile.display_name || `@${profile.username}`;

  return (
    <main className="mx-auto max-w-5xl px-4 py-8">
      <Link href={`/profile/${profile.username}`} className="text-sm text-muted-foreground hover:text-foreground">
        {t("backToProfile", { name: displayName })}
      </Link>
      <div className="mt-3 flex items-start justify-between gap-4">
        <div>
          <h1 className="font-serif text-3xl tracking-tight">
            {t("heading", { name: displayName })}
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {t("summary", { shelves: userShelves.filter((s) => s.is_public).length, bottles: totalBottles })}
          </p>
        </div>
        {isSelf && (
          <Link
            href="/me/collection/shelf"
            className="shrink-0 rounded-md border border-border bg-card px-3 py-1.5 text-xs text-primary transition-colors hover:border-primary/60"
          >
            {t("manageMine")}
          </Link>
        )}
      </div>

      {userShelves.length === 0 ? (
        <div className="mt-8 rounded-xl border border-border bg-card/40 p-16 text-center text-sm text-muted-foreground">
          {isSelf
            ? t("emptySelf")
            : t("emptyOther", { name: displayName })}
        </div>
      ) : (
        <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
          {userShelves.map((s) => (
            <ShelfThumbnail
              key={s.id}
              bottles={(bottlesByShelf.get(s.id) ?? []).slice(0, 8)}
              theme={s.theme as ShelfTheme}
              name={s.name}
              count={(bottlesByShelf.get(s.id) ?? []).length}
              href={`/profile/${profile.username}/shelf/${s.id}`}
            />
          ))}
        </div>
      )}
    </main>
  );
}
