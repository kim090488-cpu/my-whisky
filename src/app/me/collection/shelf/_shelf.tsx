import Link from "next/link";
import { bottlingImageUrl, collectionCutoutUrl } from "@/lib/uploads/storage";
import type { ShelfBottle } from "./page";

const PER_SHELF = 7;
const MIN_SHELVES = 3; // 비어도 최소 3단은 보여줌

export function Shelf({ bottles }: { bottles: ShelfBottle[] }) {
  const rows: ShelfBottle[][] = [];
  for (let i = 0; i < bottles.length; i += PER_SHELF) {
    rows.push(bottles.slice(i, i + PER_SHELF));
  }
  // 최소 단수 채우기 (빈 선반)
  while (rows.length < MIN_SHELVES) rows.push([]);
  const isEmpty = bottles.length === 0;
  return (
    <section>
      <h2 className="mb-4 font-serif text-lg">홈바</h2>
      <div className="relative overflow-hidden rounded-xl border border-amber-950/40 bg-gradient-to-b from-stone-900 via-amber-950/15 to-stone-950 p-6 shadow-inner shadow-black/40">
        {rows.map((row, i) => (
          <ShelfRow key={i} bottles={row} />
        ))}
        {isEmpty && (
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
            <div className="pointer-events-auto rounded-lg border border-border/60 bg-background/80 px-5 py-4 text-center backdrop-blur">
              <p className="text-sm text-muted-foreground">선반이 비어있어요.</p>
              <Link
                href="/me/collection/add-photo"
                className="mt-2 inline-block text-sm text-primary hover:underline"
              >
                📷 내 보틀 사진 찍어 올리기 →
              </Link>
              <div className="mt-1 text-[11px] text-muted-foreground/70">
                또는{" "}
                <Link href="/whiskies" className="hover:underline">
                  카탈로그에서 추가
                </Link>
              </div>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}

function ShelfRow({ bottles }: { bottles: ShelfBottle[] }) {
  return (
    <div className="mb-6 last:mb-0">
      <div className="flex min-h-[8rem] items-end justify-center gap-1 overflow-x-auto pb-1 sm:min-h-[10rem] sm:gap-2">
        {bottles.map((b) => (
          <Bottle key={b.itemId} bottle={b} size="lg" />
        ))}
      </div>
      {/* 선반 나무판 */}
      <div className="relative mt-1 h-3 rounded-sm bg-gradient-to-b from-amber-950/90 via-amber-950 to-stone-950 shadow-[0_4px_8px_rgba(0,0,0,0.5)]">
        <div className="absolute inset-x-0 top-0 h-px bg-amber-800/60" />
      </div>
    </div>
  );
}

export function FinishedSection({ bottles }: { bottles: ShelfBottle[] }) {
  return (
    <section>
      <h2 className="mb-4 font-serif text-lg text-muted-foreground">
        비운 보틀 · {bottles.length}
      </h2>
      <div className="rounded-xl border border-border bg-card/20 p-4">
        <div className="flex flex-wrap items-end gap-2">
          {bottles.map((b) => (
            <Bottle key={b.itemId} bottle={b} size="sm" dim />
          ))}
        </div>
      </div>
    </section>
  );
}

export function WishlistSection({ bottles }: { bottles: ShelfBottle[] }) {
  return (
    <section>
      <h2 className="mb-4 font-serif text-lg">
        위시리스트 · <span className="text-muted-foreground">{bottles.length}</span>
      </h2>
      {/* 유리 진열장 느낌 */}
      <div className="rounded-xl border border-sky-900/30 bg-gradient-to-b from-sky-950/20 to-stone-950 p-6 shadow-inner shadow-sky-950/30">
        <div className="flex flex-wrap items-end justify-center gap-2 sm:gap-3">
          {bottles.map((b) => (
            <Bottle key={b.itemId} bottle={b} size="md" />
          ))}
        </div>
      </div>
    </section>
  );
}

function Bottle({
  bottle,
  size,
  dim,
}: {
  bottle: ShelfBottle;
  size: "sm" | "md" | "lg";
  dim?: boolean;
}) {
  // 우선순위: 유저가 찍은 cutout > 공식 라벨 > SVG 폴백
  const cutoutUrl = collectionCutoutUrl(bottle.cutout_url);
  const labelUrl = bottlingImageUrl(bottle.label_image_url);
  const imgUrl = cutoutUrl ?? labelUrl;
  const heightCls = size === "lg" ? "h-28 sm:h-36" : size === "md" ? "h-24 sm:h-28" : "h-16 sm:h-20";
  const displayName = bottle.name_kr ?? bottle.name;
  return (
    <Link
      href={`/whiskies/${bottle.bottlingId}`}
      className={`group relative flex flex-col items-center ${dim ? "opacity-55 hover:opacity-100" : ""}`}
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
  // 라벨 없을 때 폴백: 보틀 실루엣 + 이름 이니셜
  const initial = name.trim().charAt(0).toUpperCase();
  return (
    <svg viewBox="0 0 40 128" className={`${heightCls} w-auto drop-shadow-[0_4px_6px_rgba(0,0,0,0.6)]`}>
      {/* 병목 */}
      <rect x="17" y="2" width="6" height="18" fill="#1a0a05" rx="1" />
      {/* 어깨 → 몸통 */}
      <path
        d="M14,20 Q12,24 12,30 L12,120 Q12,126 18,126 L22,126 Q28,126 28,120 L28,30 Q28,24 26,20 Z"
        fill="#2a1810"
        stroke="#0a0500"
        strokeWidth="0.5"
      />
      {/* 라벨 */}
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
      {/* 하이라이트 */}
      <ellipse cx="16" cy="70" rx="1.5" ry="25" fill="#ffffff" opacity="0.08" />
    </svg>
  );
}
