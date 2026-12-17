import Link from "next/link";
import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { createClient } from "@/lib/supabase/server";
import { Shelf } from "../_shelf";
import { SHELF_THEMES } from "@/lib/shelves/theme";
import { toggleShelfPublic } from "@/lib/shelves/actions";
import type { ShelfBottle } from "../_types";
import type { ShelfTheme } from "@/types/database";

// React 19 form action void 반환 요구 — 캐스팅
type FormAction = (fd: FormData) => Promise<void>;
const togglePublicAction = toggleShelfPublic as unknown as FormAction;

export const dynamic = "force-dynamic";

const BASE_SHELF_ID = "base";

type Params = Promise<{ id: string; locale: string }>;

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { id, locale } = await params;
  const t = await getTranslations({ locale, namespace: "collection" });
  if (id === BASE_SHELF_ID) return { title: t("metaTitleBaseShelf") };

  const supabase = await createClient();
  const { data } = await supabase
    .from("collection_shelves")
    .select("name")
    .eq("id", id)
    .maybeSingle();
  return {
    title: data?.name
      ? t("metaTitleShelf", { name: data.name })
      : t("metaTitleShelfFallback"),
  };
}

export default async function ShelfDetailPage({ params }: { params: Params }) {
  const t = await getTranslations("collection.shelfDetail");
  const { id } = await params;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect(`/login?next=/me/collection/shelf/${id}`);

  const isBase = id === BASE_SHELF_ID;
  let shelfName = t("baseName");
  let theme: ShelfTheme = "wood";
  let isPublic = false;

  if (!isBase) {
    const { data: shelf } = await supabase
      .from("collection_shelves")
      .select("id, name, theme, is_public, user_id")
      .eq("id", id)
      .maybeSingle();
    if (!shelf || shelf.user_id !== user.id) notFound();
    shelfName = shelf.name;
    theme = shelf.theme;
    isPublic = !!shelf.is_public;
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
        {t("backToShelves")}
      </Link>
      <div className="mt-3 flex items-start justify-between gap-4">
        <div className="min-w-0">
          <h1 className="font-serif text-3xl tracking-tight">
            <span className="mr-2">{spec.emoji}</span>
            {shelfName}
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {t("subtitle", { theme: spec.label, count: bottles.length })}
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <Link
            href={`/me/collection/add-photo?shelf_id=${id}`}
            className="rounded-md border border-border bg-card px-3 py-1.5 text-xs text-primary transition-colors hover:border-primary/60"
          >
            {t("addPhoto")}
          </Link>
          {!isBase && (
            <Link
              href={`/me/collection/shelf/${id}/edit`}
              className="rounded-md border border-border bg-card px-3 py-1.5 text-xs text-muted-foreground transition-colors hover:text-foreground"
            >
              {t("edit")}
            </Link>
          )}
        </div>
      </div>

      {!isBase && (
        <form
          action={togglePublicAction}
          className={
            "mt-4 flex items-center justify-between gap-3 rounded-lg border p-3 " +
            (isPublic
              ? "border-amber-400/30 bg-amber-400/5"
              : "border-border bg-card/40")
          }
        >
          <input type="hidden" name="id" value={id} />
          <input type="hidden" name="next" value={isPublic ? "private" : "public"} />
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span
                className={
                  "rounded-full border px-1.5 py-0.5 text-[10px] font-medium " +
                  (isPublic
                    ? "border-amber-400/50 bg-amber-400/15 text-amber-200"
                    : "border-border text-muted-foreground")
                }
              >
                {isPublic ? t("badgePublic") : t("badgePrivate")}
              </span>
              <span className="text-xs text-foreground">
                {isPublic
                  ? t("publicLineOn")
                  : t("publicLineOff")}
              </span>
            </div>
            <p className="mt-1 text-[11px] text-muted-foreground">
              {isPublic
                ? t("publicDescOn")
                : t("publicDescOff")}
            </p>
          </div>
          <button
            type="submit"
            className={
              "shrink-0 rounded-md border px-3 py-1.5 text-xs font-medium transition-colors " +
              (isPublic
                ? "border-border bg-card text-muted-foreground hover:text-foreground"
                : "border-amber-400/60 bg-amber-400/20 text-amber-200 hover:bg-amber-400/30")
            }
          >
            {isPublic ? t("toToPrivate") : t("toToPublic")}
          </button>
        </form>
      )}

      <div className="mt-6">
        <Shelf
          bottles={bottles}
          theme={theme}
          emptyHref={`/me/collection/add-photo?shelf_id=${id}`}
          emptyLabel={t("emptyShelfCta")}
        />
      </div>
    </main>
  );
}
