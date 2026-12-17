import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { createClient } from "@/lib/supabase/server";
import { Shelf } from "@/app/[locale]/me/collection/shelf/_shelf";
import { SHELF_THEMES } from "@/lib/shelves/theme";
import type { ShelfBottle } from "@/app/[locale]/me/collection/shelf/_types";
import type { ShelfTheme } from "@/types/database";

export const dynamic = "force-dynamic";

type Params = Promise<{ locale: string; username: string; id: string }>;

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { locale, username, id } = await params;
  const t = await getTranslations({ locale, namespace: "shelf.detail" });
  const supabase = await createClient();

  const { data: profile } = await supabase
    .from("profiles")
    .select("display_name, username")
    .eq("username", decodeURIComponent(username).toLowerCase())
    .maybeSingle();
  if (!profile) return { title: t("notFoundTitle") };

  const { data: shelf } = await supabase
    .from("collection_shelves")
    .select("name, is_public")
    .eq("id", id)
    .maybeSingle();
  if (!shelf || !shelf.is_public) return { title: t("privateTitle") };

  const name = profile.display_name || `@${profile.username}`;
  const title = t("metaTitle", { shelfName: shelf.name, name });
  return {
    title,
    description: t("metaDesc", { name, shelfName: shelf.name }),
    openGraph: {
      title,
      description: t("metaOgDesc", { name, shelfName: shelf.name }),
    },
  };
}

export default async function PublicShelfDetailPage({ params }: { params: Params }) {
  const { username: usernameRaw, id } = await params;
  const username = decodeURIComponent(usernameRaw).toLowerCase();
  const t = await getTranslations("shelf.detail");
  const supabase = await createClient();

  const { data: profile } = await supabase
    .from("profiles")
    .select("id, username, display_name")
    .eq("username", username)
    .maybeSingle();
  if (!profile) notFound();

  const { data: shelf } = await supabase
    .from("collection_shelves")
    .select("id, name, theme, is_public, user_id")
    .eq("id", id)
    .maybeSingle();
  if (!shelf || shelf.user_id !== profile.id) notFound();

  const {
    data: { user },
  } = await supabase.auth.getUser();
  const isSelf = user?.id === profile.id;

  if (!shelf.is_public && !isSelf) notFound();

  const { data: items } = await supabase
    .from("collection_items")
    .select("id, bottling_id, status, cutout_url, created_at")
    .eq("shelf_id", id)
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

  const theme = shelf.theme as ShelfTheme;
  const spec = SHELF_THEMES[theme];
  const displayName = profile.display_name || `@${profile.username}`;

  return (
    <main className="mx-auto max-w-5xl px-4 py-8">
      <Link
        href={`/profile/${profile.username}/shelf`}
        className="text-sm text-muted-foreground hover:text-foreground"
      >
        {t("backToShelves", { name: displayName })}
      </Link>
      <div className="mt-3 flex items-start justify-between gap-4">
        <div>
          <h1 className="font-serif text-3xl tracking-tight">
            <span className="mr-2">{spec.emoji}</span>
            {shelf.name}
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {t("subtitle", { name: displayName, theme: spec.label, count: bottles.length })}
          </p>
        </div>
        {isSelf && (
          <Link
            href={`/me/collection/shelf/${id}/edit`}
            className="shrink-0 rounded-md border border-border bg-card px-3 py-1.5 text-xs text-muted-foreground transition-colors hover:text-foreground"
          >
            {t("edit")}
          </Link>
        )}
      </div>

      <div className="mt-6">
        <Shelf bottles={bottles} theme={theme} />
      </div>
    </main>
  );
}
