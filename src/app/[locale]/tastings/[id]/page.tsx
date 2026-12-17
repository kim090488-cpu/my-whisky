import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { createClient } from "@/lib/supabase/server";
import { Avatar } from "@/components/avatar";
import {
  COUNTRY_FLAG, COUNTRY_LABEL, CASK_LABEL,
  formatAge, formatAbv,
} from "@/lib/format";
import { LikeButton } from "@/components/social/like-button";
import { CommentsThread } from "@/components/social/comments-thread";
import { ReportButton } from "@/components/social/report-button";
import { TranslateButton } from "@/components/social/translate-button";
import { ShareButton } from "@/components/share-button";
import { FlavorRadar } from "@/components/social/flavor-radar";
import { bottlingImageUrl, tastingPhotoUrl } from "@/lib/uploads/storage";
import { PhotoGallery } from "@/components/tastings/photo-gallery";
import { TagChips } from "@/components/tag-input";
import type { WhiskyCountry } from "@/types/database";

export const dynamic = "force-dynamic";

type Params = Promise<{ id: string; locale: string }>;

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { id, locale } = await params;
  const t = await getTranslations({ locale, namespace: "tasting.detail" });
  const supabase = await createClient();
  const { data: tn } = await supabase
    .from("tastings")
    .select("score, notes, bottling_id, user_id, visibility")
    .eq("id", id)
    .maybeSingle();
  if (!tn) return { title: t("notFoundMetaTitle") };

  const [bRes, pRes] = await Promise.all([
    supabase.from("bottling_card_stats").select("name, name_kr, distillery_name, distillery_name_kr").eq("id", tn.bottling_id).maybeSingle(),
    supabase.from("profiles").select("username, display_name").eq("id", tn.user_id).maybeSingle(),
  ]);
  const b = bRes.data;
  const p = pRes.data;
  const author = p?.display_name ?? p?.username ?? t("anonymous");
  const titleParts = b
    ? [`${b.distillery_name_kr ?? b.distillery_name} ${b.name_kr ?? b.name}`]
    : [t("metaTitleFallback")];
  if (tn.score !== null) titleParts.push(t("metaScoreSuffix", { score: tn.score }));
  const title = `${titleParts.join(" · ")} ${t("metaTitleSuffix")}`;
  const desc = (tn.notes ?? "").slice(0, 140) || t("metaDescFallback", { author });

  return {
    title,
    description: desc,
    openGraph: {
      title,
      description: `by ${author}`,
      type: "article",
    },
    twitter: {
      card: "summary_large_image",
      title,
      description: desc,
    },
  };
}

export default async function TastingDetailPage({ params }: { params: Params }) {
  const { id } = await params;
  const supabase = await createClient();

  // RLS — 권한 없으면 null 반환
  const { data: tn } = await supabase
    .from("tastings")
    .select(
      "id, tasted_at, score, notes, color, photos, visibility, user_id, bottling_id, like_count, comment_count, created_at, would_buy_again, value_for_money, recommended_for, sweetness, smokiness, fruitiness, spiciness, smoothness, complexity, finish_length, purchase_price, purchase_currency, purchased_at_place, food_pairing, tags",
    )
    .eq("id", id)
    .maybeSingle();
  if (!tn) notFound();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  const [profileRes, bRes, myLikeRes] = await Promise.all([
    supabase
      .from("profiles")
      .select("id, username, display_name, avatar_url")
      .eq("id", tn.user_id)
      .maybeSingle(),
    supabase
      .from("bottlings")
      .select(
        "id, name, name_kr, age_years, abv, cask_type, label_image_url, distillery:distilleries(id, name, name_kr, country, region)",
      )
      .eq("id", tn.bottling_id)
      .maybeSingle(),
    user
      ? supabase
          .from("tasting_likes")
          .select("id")
          .eq("user_id", user.id)
          .eq("tasting_id", id)
          .maybeSingle()
      : Promise.resolve({ data: null }),
  ]);

  const profile = profileRes.data;
  const b = bRes.data;
  const d = b && (Array.isArray(b.distillery) ? b.distillery[0] : b.distillery);
  const myLiked = !!myLikeRes.data;

  const t = await getTranslations("tasting.detail");
  const authorName = profile?.display_name ?? profile?.username ?? t("anonymous");
  const bottlingThumbUrl = b ? bottlingImageUrl(b.label_image_url) : null;

  return (
    <main className="mx-auto max-w-2xl px-4 py-8">
      {b && (
        <Link href={`/whiskies/${b.id}`} className="text-sm text-neutral-500 hover:text-neutral-300">
          ← {b.name_kr ?? b.name}
        </Link>
      )}

      {/* 작성자 헤더 */}
      <header className="mt-4 flex items-center gap-3">
        <Avatar name={authorName} avatarUrl={profile?.avatar_url} size={44} />
        <div>
          {profile?.username ? (
            <Link href={`/profile/${profile.username}`} className="font-medium hover:text-amber-300">
              {authorName}
            </Link>
          ) : (
            <span className="font-medium">{authorName}</span>
          )}
          <div className="text-xs text-neutral-500">
            {tn.tasted_at}
            {tn.visibility !== "public" && (
              <span className="ml-2 rounded bg-neutral-800 px-1.5 py-0.5 text-[10px] text-neutral-400">
                {tn.visibility === "private" ? t("visibilityPrivate") : t("visibilityFollowers")}
              </span>
            )}
          </div>
        </div>
      </header>

      {/* 보틀링 카드 + 점수 */}
      {b && (
        <Link
          href={`/whiskies/${b.id}`}
          className="mt-6 flex items-center gap-4 rounded-lg border border-neutral-800 bg-neutral-900/40 p-4 hover:border-amber-700/60"
        >
          <div className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded bg-neutral-950">
            {bottlingThumbUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={bottlingThumbUrl} alt={b.name} className="h-full w-full object-contain" />
            ) : (
              <span className="text-[10px] text-muted-foreground/60">{t("noPhoto")}</span>
            )}
          </div>
          <div className="min-w-0 flex-1">
            <div className="text-xs text-neutral-500">
              {d && (
                <>
                  {COUNTRY_FLAG[d.country as WhiskyCountry]} {d.name_kr ?? d.name} · {d.region ?? COUNTRY_LABEL[d.country as WhiskyCountry]}
                </>
              )}
            </div>
            <div className="mt-0.5 font-medium">{b.name_kr ?? b.name}</div>
            {b.name_kr && b.name_kr !== b.name && (
              <div className="text-[11px] text-neutral-500">{b.name}</div>
            )}
            <div className="mt-1 text-xs text-neutral-500">
              {formatAge(b.age_years)} · {formatAbv(b.abv)}
              {b.cask_type && b.cask_type !== "unknown" && ` · ${CASK_LABEL[b.cask_type]}`}
            </div>
          </div>
          {tn.score !== null && (
            <div className="shrink-0 text-right">
              <div className="text-3xl font-semibold text-amber-300 leading-none">{tn.score}</div>
              <div className="text-[10px] text-neutral-500">/ 100</div>
            </div>
          )}
        </Link>
      )}

      {/* 향미 프로필 */}
      {(tn.sweetness !== null || tn.smokiness !== null || tn.fruitiness !== null ||
        tn.spiciness !== null || tn.smoothness !== null || tn.complexity !== null ||
        tn.finish_length !== null) && (
        <div className="mt-4 rounded-lg border border-neutral-800 bg-neutral-900/40 p-4">
          <div className="mb-2 text-xs font-medium uppercase tracking-wide text-neutral-500">
            {t("flavorProfile")}
          </div>
          <FlavorRadar
            values={{
              sweetness: tn.sweetness,
              smokiness: tn.smokiness,
              fruitiness: tn.fruitiness,
              spiciness: tn.spiciness,
              smoothness: tn.smoothness,
              complexity: tn.complexity,
              finish_length: tn.finish_length,
            }}
          />
        </div>
      )}

      {/* 노트 본문 */}
      <section className="mt-8 space-y-4">
        {tn.color && (
          <Block label={t("blockColor")}>
            <p className="text-sm text-neutral-200">{tn.color}</p>
          </Block>
        )}
        {tn.notes && (
          <Block label={t("blockNotes")}>
            <p className="whitespace-pre-wrap text-base leading-relaxed text-neutral-100">{tn.notes}</p>
            {user && (
              <TranslateButton
                entityType="tasting"
                entityId={tn.id}
                field="notes"
                text={tn.notes}
              />
            )}
          </Block>
        )}

        {tn.photos && tn.photos.length > 0 && (
          <PhotoGallery urls={tn.photos.map((p) => tastingPhotoUrl(p))} />
        )}

        {!tn.color && !tn.notes && (
          <p className="text-sm text-neutral-500">{t("emptyBody")}</p>
        )}

        {(tn.tags?.length ?? 0) > 0 && (
          <TagChips tags={tn.tags as string[]} />
        )}
      </section>

      {/* 좋아요 + 댓글 (default open) */}
      <section className="mt-10 border-t border-neutral-900 pt-6">
        <div className="mb-4 flex items-center justify-end gap-4">
          {user?.id === tn.user_id && (
            <Link
              href={`/tastings/${tn.id}/edit`}
              className="text-xs text-muted-foreground transition-colors hover:text-foreground"
            >
              {t("edit")}
            </Link>
          )}
          <ShareButton
            title={
              b
                ? t("shareTitleWithBottling", { bottling: b.name_kr ?? b.name })
                : t("shareTitleFallback")
            }
            text={
              b
                ? tn.score !== null
                  ? t("shareTextWithBottlingAndScore", {
                      author: authorName,
                      bottling: b.name_kr ?? b.name,
                      score: tn.score,
                    })
                  : t("shareTextWithBottling", {
                      author: authorName,
                      bottling: b.name_kr ?? b.name,
                    })
                : t("shareTextFallback", { author: authorName })
            }
            url={`/tastings/${tn.id}`}
            className="text-xs text-muted-foreground transition-colors hover:text-foreground inline-flex items-center gap-1"
          />
          <ReportButton
            targetTable="tasting"
            targetId={tn.id}
            ownerId={tn.user_id}
            currentUserId={user?.id ?? null}
            loginHref={`/login?next=/tastings/${tn.id}`}
          />
          <LikeButton
            tastingId={tn.id}
            initialLiked={myLiked}
            initialCount={tn.like_count}
            currentUserId={user?.id ?? null}
            loginHref={`/login?next=/tastings/${tn.id}`}
          />
        </div>
        <CommentsThread
          tastingId={tn.id}
          initialCount={tn.comment_count}
          currentUserId={user?.id ?? null}
          loginHref={`/login?next=/tastings/${tn.id}`}
          defaultOpen
        />
      </section>
    </main>
  );
}

function Block({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <div className="mb-1 text-xs font-medium uppercase tracking-wide text-neutral-500">{label}</div>
      {children}
    </div>
  );
}
