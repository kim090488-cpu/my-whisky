import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { bottlingImageUrl, collectionCutoutUrl } from "@/lib/uploads/storage";
import { SHELF_THEMES } from "@/lib/shelves/theme";
import type { ShelfTheme } from "@/types/database";
import type { ShelfBottle } from "./_types";

const PER_SHELF = 7;
const MIN_SHELVES = 3;

export async function Shelf({
  bottles,
  theme = "wood",
  emptyHref,
  emptyLabel,
}: {
  bottles: ShelfBottle[];
  theme?: ShelfTheme;
  emptyHref?: string;
  emptyLabel?: string;
}) {
  const t = await getTranslations("collection.shelfDetail");
  const spec = SHELF_THEMES[theme];
  const rows: ShelfBottle[][] = [];
  for (let i = 0; i < bottles.length; i += PER_SHELF) {
    rows.push(bottles.slice(i, i + PER_SHELF));
  }
  while (rows.length < MIN_SHELVES) rows.push([]);
  const isEmpty = bottles.length === 0;
  return (
    <div className={`relative overflow-hidden rounded-xl border ${spec.containerCls} p-6`}>
      {rows.map((row, i) => (
        <ShelfRow key={i} bottles={row} plankCls={spec.plankCls} />
      ))}
      {isEmpty && emptyHref && (
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
          <div className="pointer-events-auto rounded-lg border border-border/60 bg-background/80 px-5 py-4 text-center backdrop-blur">
            <p className="text-sm text-muted-foreground">{t("emptyShelf")}</p>
            <Link
              href={emptyHref}
              className="mt-2 inline-block text-sm text-primary hover:underline"
            >
              {emptyLabel ?? t("emptyDefaultCta")}
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}

function ShelfRow({ bottles, plankCls }: { bottles: ShelfBottle[]; plankCls: string }) {
  return (
    <div className="mb-6 last:mb-0">
      <div className="flex min-h-[8rem] items-end justify-center gap-1 overflow-x-auto pb-1 sm:min-h-[10rem] sm:gap-2">
        {bottles.map((b) => (
          <Bottle key={b.itemId} bottle={b} size="lg" />
        ))}
      </div>
      <div className={`relative mt-1 h-3 rounded-sm ${plankCls}`}>
        <div className="absolute inset-x-0 top-0 h-px bg-white/10" />
      </div>
    </div>
  );
}

function Bottle({
  bottle,
  size,
}: {
  bottle: ShelfBottle;
  size: "sm" | "md" | "lg";
}) {
  const cutoutUrl = collectionCutoutUrl(bottle.cutout_url);
  const labelUrl = bottlingImageUrl(bottle.label_image_url);
  const imgUrl = cutoutUrl ?? labelUrl;
  const heightCls =
    size === "lg" ? "h-28 sm:h-36" : size === "md" ? "h-24 sm:h-28" : "h-16 sm:h-20";
  const displayName = bottle.name_kr ?? bottle.name;
  return (
    <Link
      href={`/whiskies/${bottle.bottlingId}`}
      className="group relative flex flex-col items-center"
      title={displayName}
    >
      {imgUrl ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={imgUrl}
          alt={displayName}
          className={`${heightCls} w-auto object-contain drop-shadow-[0_4px_6px_rgba(0,0,0,0.6)] transition-transform group-hover:-translate-y-1`}
        />
      ) : (
        <BottleSvg name={displayName} heightCls={heightCls} />
      )}
      <div className="mt-1 max-w-[80px] truncate text-center text-[10px] text-muted-foreground opacity-0 transition-opacity group-hover:opacity-100">
        {displayName}
      </div>
    </Link>
  );
}

function BottleSvg({ name, heightCls }: { name: string; heightCls: string }) {
  const initial = name.trim().charAt(0).toUpperCase();
  return (
    <svg
      viewBox="0 0 40 128"
      className={`${heightCls} w-auto drop-shadow-[0_4px_6px_rgba(0,0,0,0.6)]`}
    >
      <rect x="17" y="2" width="6" height="18" fill="#1a0a05" rx="1" />
      <path
        d="M14,20 Q12,24 12,30 L12,120 Q12,126 18,126 L22,126 Q28,126 28,120 L28,30 Q28,24 26,20 Z"
        fill="#2a1810"
        stroke="#0a0500"
        strokeWidth="0.5"
      />
      <rect x="14" y="55" width="12" height="35" fill="#d4a860" rx="0.5" />
      <text
        x="20"
        y="76"
        fontSize="8"
        fontFamily="serif"
        textAnchor="middle"
        fill="#2a1810"
        fontWeight="bold"
      >
        {initial}
      </text>
      <ellipse cx="16" cy="70" rx="1.5" ry="25" fill="#ffffff" opacity="0.08" />
    </svg>
  );
}

// ─── 썸네일 (목록 뷰용) ──────────────────────────────────────────
export async function ShelfThumbnail({
  bottles,
  theme,
  name,
  count,
  href,
  isPublic,
}: {
  bottles: ShelfBottle[]; // 최대 몇 개 미리보기
  theme: ShelfTheme;
  name: string;
  count: number;
  href: string;
  isPublic?: boolean | null;
}) {
  const [tThumb, tPublic] = await Promise.all([
    getTranslations("shelf.thumb"),
    getTranslations("collection.shelfDetail"),
  ]);
  const spec = SHELF_THEMES[theme];
  // 2단 썸네일 — 각 단 4개까지
  const row1 = bottles.slice(0, 4);
  const row2 = bottles.slice(4, 8);
  const rows = [row1, row2];
  return (
    <Link
      href={href}
      className={`group block overflow-hidden rounded-xl border ${spec.thumbContainerCls} relative transition-transform hover:-translate-y-1`}
    >
      {isPublic !== undefined && isPublic !== null && (
        <span
          className={
            "absolute right-2 top-2 z-10 rounded-full border px-1.5 py-0.5 text-[9px] font-medium backdrop-blur-sm " +
            (isPublic
              ? "border-amber-400/40 bg-amber-400/15 text-amber-200"
              : "border-border bg-background/70 text-muted-foreground")
          }
        >
          {isPublic ? tPublic("badgePublic") : tPublic("badgePrivate")}
        </span>
      )}
      <div className="p-3">
        {rows.map((row, i) => (
          <div key={i} className="mb-2 last:mb-0">
            <div className="flex min-h-[2.5rem] items-end justify-center gap-0.5">
              {row.map((b) => (
                <ThumbBottle key={b.itemId} bottle={b} />
              ))}
              {row.length === 0 && i === 0 && (
                <span className="text-[10px] text-muted-foreground/60">{tThumb("empty")}</span>
              )}
            </div>
            <div className={`mt-0.5 h-1 rounded-sm ${spec.plankCls}`} />
          </div>
        ))}
      </div>
      <div className="border-t border-border/50 bg-background/40 px-3 py-2">
        <div className="flex items-baseline justify-between gap-2">
          <div className="min-w-0">
            <div className="truncate text-sm font-medium">
              <span className="mr-1">{spec.emoji}</span>
              {name}
            </div>
            <div className="text-[10px] text-muted-foreground">{spec.label}</div>
          </div>
          <div className="shrink-0 text-xs tabular-nums text-muted-foreground">
            {tThumb("bottlesCount", { count })}
          </div>
        </div>
      </div>
    </Link>
  );
}

function ThumbBottle({ bottle }: { bottle: ShelfBottle }) {
  const cutoutUrl = collectionCutoutUrl(bottle.cutout_url);
  const labelUrl = bottlingImageUrl(bottle.label_image_url);
  const imgUrl = cutoutUrl ?? labelUrl;
  if (imgUrl) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={imgUrl}
        alt=""
        className="h-10 w-auto object-contain drop-shadow-[0_2px_3px_rgba(0,0,0,0.5)]"
      />
    );
  }
  return (
    <div className="h-10 w-3 rounded-sm bg-stone-700" />
  );
}
