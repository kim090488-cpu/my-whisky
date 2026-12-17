/* eslint-disable @next/next/no-img-element */
import { ImageResponse } from "next/og";
import { getTranslations } from "next-intl/server";
import { createClient } from "@/lib/supabase/server";
import { bottlingImageUrl, collectionCutoutUrl } from "@/lib/uploads/storage";

export const runtime = "nodejs";
// TODO(i18n): `alt` is a static export and can't call getTranslations; using a neutral fallback.
export const alt = "ds.whiskey shelves";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default async function OgImage({ params }: { params: { username: string; locale?: string } }) {
  const username = decodeURIComponent(params.username).toLowerCase();
  const locale = params.locale ?? "ko";
  const t = await getTranslations({ locale, namespace: "profile.shelfOg" });
  const supabase = await createClient();

  const { data: profile } = await supabase
    .from("profiles")
    .select("id, username, display_name")
    .eq("username", username)
    .maybeSingle();

  if (!profile) {
    return new ImageResponse(
      (
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            width: "100%",
            height: "100%",
            background: "#0a0a0a",
            color: "#fbbf24",
            fontFamily: "serif",
            fontSize: 60,
          }}
        >
          ds.whiskey
        </div>
      ),
      size,
    );
  }

  // 공개 shelf + 보틀 몇 개 미리보기
  const { data: items } = await supabase
    .from("collection_items")
    .select("cutout_url, bottling_id, shelf_id")
    .in(
      "shelf_id",
      ((await supabase
        .from("collection_shelves")
        .select("id")
        .eq("user_id", profile.id)
        .eq("is_public", true)).data ?? []).map((s) => s.id),
    )
    .limit(100);

  const bottlingIds = (items ?? [])
    .map((it) => it.bottling_id)
    .filter((x): x is string => typeof x === "string");
  const labelMap = new Map<string, string | null>();
  if (bottlingIds.length > 0) {
    const { data: rows } = await supabase
      .from("bottling_card_stats")
      .select("id, label_image_url")
      .in("id", bottlingIds);
    (rows ?? []).forEach((r) => {
      if (r.id) labelMap.set(r.id, r.label_image_url);
    });
  }

  // 각 아이템의 썸네일 URL (cutout > label)
  const previews = (items ?? [])
    .slice(0, 7)
    .map((it) => {
      const cutout = collectionCutoutUrl(it.cutout_url);
      const label = it.bottling_id ? bottlingImageUrl(labelMap.get(it.bottling_id) ?? null) : null;
      return cutout ?? label;
    })
    .filter((x): x is string => typeof x === "string");

  const totalBottles = items?.length ?? 0;
  const name = profile.display_name || `@${profile.username}`;

  return new ImageResponse(
    (
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          width: "100%",
          height: "100%",
          background: "linear-gradient(180deg, #1c1917 0%, #0a0a0a 100%)",
          padding: 60,
          color: "white",
          fontFamily: "serif",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
          <div style={{ fontSize: 28, color: "#fbbf24" }}>ds.whiskey</div>
          <div style={{ fontSize: 22, color: "#78716c" }}>{t("ownedSuffix", { count: totalBottles })}</div>
        </div>

        <div style={{ marginTop: 20, fontSize: 72, fontWeight: 600 }}>
          {t("heading", { name })}
        </div>
        <div style={{ marginTop: 10, fontSize: 28, color: "#a8a29e" }}>
          {t("subheading")}
        </div>

        {/* 보틀 선반 미리보기 */}
        <div
          style={{
            display: "flex",
            marginTop: 50,
            flex: 1,
            flexDirection: "column",
            justifyContent: "flex-end",
          }}
        >
          <div
            style={{
              display: "flex",
              alignItems: "flex-end",
              justifyContent: "center",
              gap: 16,
              padding: "0 20px",
            }}
          >
            {previews.length > 0 ? (
              previews.map((url, i) => (
                <img
                  key={i}
                  src={url}
                  alt=""
                  width={100}
                  height={180}
                  style={{ objectFit: "contain" }}
                />
              ))
            ) : (
              <div style={{ fontSize: 24, color: "#57534e" }}>{t("empty")}</div>
            )}
          </div>
          {/* 나무 선반 bar */}
          <div
            style={{
              marginTop: 8,
              height: 14,
              background: "linear-gradient(180deg, #78350f, #1c1917)",
              borderRadius: 2,
            }}
          />
        </div>
      </div>
    ),
    size,
  );
}
