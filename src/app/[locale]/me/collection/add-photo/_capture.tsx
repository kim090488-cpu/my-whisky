"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Camera, ImageIcon, Loader2, RotateCcw, Check } from "lucide-react";
import { useTranslations } from "next-intl";
import { createClient } from "@/lib/supabase/client";
import { SHELF_THEMES } from "@/lib/shelves/theme";
import type { ShelfTheme } from "@/types/database";

type Bottling = {
  id: string;
  name: string;
  name_kr: string | null;
  distillery_name: string | null;
  distillery_name_kr: string | null;
};

type ShelfOption = {
  id: string;
  name: string;
  theme: ShelfTheme;
};

type Stage = "camera" | "preview" | "removing" | "removed" | "saving";

export function AddPhotoCapture({
  userId,
  shelves,
  preselectShelfId,
}: {
  userId: string;
  shelves: ShelfOption[];
  preselectShelfId: string;
}) {
  const t = useTranslations("collection.addPhoto");
  const [shelfId, setShelfId] = useState<string>(preselectShelfId);
  const router = useRouter();
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [stage, setStage] = useState<Stage>("camera");
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [capturedBlob, setCapturedBlob] = useState<Blob | null>(null);
  const [capturedUrl, setCapturedUrl] = useState<string | null>(null);
  const [cutoutBlob, setCutoutBlob] = useState<Blob | null>(null);
  const [cutoutUrl, setCutoutUrl] = useState<string | null>(null);

  const [query, setQuery] = useState("");
  const [bottlings, setBottlings] = useState<Bottling[]>([]);
  const [selectedBottling, setSelectedBottling] = useState<Bottling | null>(null);
  const [searching, setSearching] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  // 카메라 시작
  useEffect(() => {
    if (stage !== "camera") return;
    let cancelled = false;
    (async () => {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: {
            facingMode: { ideal: "environment" },
            width: { ideal: 1280 },
            height: { ideal: 1920 },
          },
          audio: false,
        });
        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
        }
      } catch (e) {
        setCameraError((e as Error).message || t("cameraErrorFallback"));
      }
    })();
    return () => {
      cancelled = true;
      streamRef.current?.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    };
  }, [stage]);

  // 캡처 → preview
  const capture = () => {
    const video = videoRef.current;
    if (!video) return;
    const canvas = document.createElement("canvas");
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.drawImage(video, 0, 0);
    canvas.toBlob(
      (blob) => {
        if (!blob) return;
        setCapturedBlob(blob);
        setCapturedUrl(URL.createObjectURL(blob));
        setStage("preview");
      },
      "image/jpeg",
      0.9,
    );
  };

  // 파일 선택 (카메라 안 되는 환경 fallback)
  const onFilePick = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setCapturedBlob(file);
    setCapturedUrl(URL.createObjectURL(file));
    setStage("preview");
  };

  // 배경 제거
  const removeBg = async () => {
    if (!capturedBlob) return;
    setStage("removing");
    try {
      // 클라이언트 전용 dynamic import — 100MB 모델, 첫 호출만 느림
      const { removeBackground } = await import("@imgly/background-removal");
      const result: Blob = await removeBackground(capturedBlob);
      setCutoutBlob(result);
      setCutoutUrl(URL.createObjectURL(result));
      setStage("removed");
    } catch (e) {
      setSaveError((e as Error).message || t("removeFail"));
      setStage("preview");
    }
  };

  // 다시 찍기
  const retake = () => {
    if (capturedUrl) URL.revokeObjectURL(capturedUrl);
    if (cutoutUrl) URL.revokeObjectURL(cutoutUrl);
    setCapturedBlob(null);
    setCapturedUrl(null);
    setCutoutBlob(null);
    setCutoutUrl(null);
    setStage("camera");
  };

  // 보틀링 검색 (fuzzy)
  useEffect(() => {
    const q = query.trim();
    if (q.length < 1) {
      setBottlings([]);
      return;
    }
    const timer = setTimeout(async () => {
      setSearching(true);
      const supabase = createClient();
      const { data } = await supabase.rpc("search_bottlings_fuzzy", { q, lim: 8 });
      setBottlings(
        ((data as Array<Record<string, unknown>>) ?? []).map((r) => ({
          id: r.id as string,
          name: r.name as string,
          name_kr: (r.name_kr as string | null) ?? null,
          distillery_name: (r.distillery_name as string | null) ?? null,
          distillery_name_kr: (r.distillery_name_kr as string | null) ?? null,
        })),
      );
      setSearching(false);
    }, 250);
    return () => clearTimeout(timer);
  }, [query]);

  // 저장: cutout → storage → collection_items insert
  const save = async () => {
    if (!cutoutBlob || !selectedBottling) return;
    setStage("saving");
    setSaveError(null);
    try {
      const supabase = createClient();
      const uuid = crypto.randomUUID();
      const path = `${userId}/${uuid}.png`;

      const { error: uploadErr } = await supabase.storage
        .from("collection-cutouts")
        .upload(path, cutoutBlob, {
          contentType: "image/png",
          upsert: false,
        });
      if (uploadErr) throw uploadErr;

      const { error: insertErr } = await supabase.from("collection_items").insert({
        user_id: userId,
        bottling_id: selectedBottling.id,
        status: "owned",
        cutout_url: path,
        shelf_id: shelfId === "base" ? null : shelfId,
      });
      if (insertErr) throw insertErr;

      const dest = shelfId === "base" ? "/me/collection/shelf/base" : `/me/collection/shelf/${shelfId}`;
      router.push(dest);
      router.refresh();
    } catch (e) {
      setSaveError((e as Error).message);
      setStage("removed");
    }
  };

  // ── RENDER ──
  return (
    <div className="space-y-4">
      {/* 카메라 or 미리보기 캔버스 */}
      <div className="relative aspect-[3/4] w-full overflow-hidden rounded-xl bg-black">
        {stage === "camera" && (
          <>
            {cameraError ? (
              <div className="flex h-full flex-col items-center justify-center gap-3 p-6 text-center text-sm text-muted-foreground">
                <p>{t("cameraErrorPrefix")}{cameraError}</p>
                <p className="text-xs">{t("cameraErrorFallbackHint")}</p>
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex items-center gap-1.5 rounded-md border border-border bg-background px-4 py-2 text-sm text-primary"
                >
                  <ImageIcon className="size-4" /> {t("pickFromGallery")}
                </button>
              </div>
            ) : (
              <>
                <video
                  ref={videoRef}
                  autoPlay
                  playsInline
                  muted
                  className="h-full w-full object-cover"
                />
                {/* 병 가이드 overlay */}
                <BottleGuide />
              </>
            )}
          </>
        )}

        {(stage === "preview" || stage === "removing") && capturedUrl && (
          <>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={capturedUrl} alt={t("capturedAlt")} className="h-full w-full object-contain" />
            {stage === "removing" && (
              <div className="absolute inset-0 flex items-center justify-center bg-black/60">
                <div className="flex flex-col items-center gap-2 text-white">
                  <Loader2 className="size-8 animate-spin" />
                  <p className="text-sm">{t("removingLine1")}</p>
                  <p className="text-[11px] text-white/70">{t("removingLine2")}</p>
                </div>
              </div>
            )}
          </>
        )}

        {(stage === "removed" || stage === "saving") && cutoutUrl && (
          <>
            <div className="h-full w-full bg-[linear-gradient(45deg,#1a1a1a_25%,transparent_25%),linear-gradient(-45deg,#1a1a1a_25%,transparent_25%),linear-gradient(45deg,transparent_75%,#1a1a1a_75%),linear-gradient(-45deg,transparent_75%,#1a1a1a_75%)] [background-position:0_0,0_8px,8px_-8px,-8px_0] [background-size:16px_16px]">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={cutoutUrl} alt={t("removedAlt")} className="h-full w-full object-contain" />
            </div>
            {stage === "saving" && (
              <div className="absolute inset-0 flex items-center justify-center bg-black/60">
                <div className="flex flex-col items-center gap-2 text-white">
                  <Loader2 className="size-8 animate-spin" />
                  <p className="text-sm">{t("savingLine")}</p>
                </div>
              </div>
            )}
          </>
        )}
      </div>

      {/* 액션 버튼 */}
      {stage === "camera" && !cameraError && (
        <div className="flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="rounded-md border border-border p-3 text-muted-foreground hover:text-foreground"
            aria-label={t("pickAria")}
          >
            <ImageIcon className="size-5" />
          </button>
          <button
            type="button"
            onClick={capture}
            className="flex-1 inline-flex items-center justify-center gap-2 rounded-md bg-primary py-3 text-sm font-medium text-primary-foreground"
          >
            <Camera className="size-5" /> {t("shoot")}
          </button>
        </div>
      )}

      {stage === "preview" && (
        <div className="flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={retake}
            className="rounded-md border border-border px-4 py-3 text-sm text-muted-foreground hover:text-foreground"
          >
            <RotateCcw className="mr-1 inline size-4" /> {t("retake")}
          </button>
          <button
            type="button"
            onClick={removeBg}
            className="flex-1 rounded-md bg-primary py-3 text-sm font-medium text-primary-foreground"
          >
            {t("removeBg")}
          </button>
        </div>
      )}

      {stage === "removed" && (
        <>
          <div className="flex items-center justify-between gap-3">
            <button
              type="button"
              onClick={retake}
              className="rounded-md border border-border px-4 py-3 text-sm text-muted-foreground hover:text-foreground"
            >
              <RotateCcw className="mr-1 inline size-4" /> {t("retake")}
            </button>
          </div>

          <div className="rounded-lg border border-border bg-card/40 p-4">
            <label className="text-xs font-medium text-muted-foreground">
              {t("chooseShelfLabel")}
            </label>
            <div className="mt-2 flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => setShelfId("base")}
                className={`rounded-md border px-3 py-1.5 text-xs transition-colors ${
                  shelfId === "base"
                    ? "border-primary bg-primary/10 text-primary"
                    : "border-border text-muted-foreground hover:text-foreground"
                }`}
              >
                {t("baseShelfChip")}
              </button>
              {shelves.map((s) => {
                const spec = SHELF_THEMES[s.theme];
                return (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => setShelfId(s.id)}
                    className={`rounded-md border px-3 py-1.5 text-xs transition-colors ${
                      shelfId === s.id
                        ? "border-primary bg-primary/10 text-primary"
                        : "border-border text-muted-foreground hover:text-foreground"
                    }`}
                  >
                    {spec.emoji} {s.name}
                  </button>
                );
              })}
              <a
                href="/me/collection/shelf/new"
                target="_blank"
                rel="noopener"
                className="rounded-md border border-dashed border-border px-3 py-1.5 text-xs text-muted-foreground hover:border-primary/60 hover:text-primary"
              >
                {t("newShelfChip")}
              </a>
            </div>
          </div>

          <div className="rounded-lg border border-border bg-card/40 p-4">
            <label className="text-xs font-medium text-muted-foreground">
              {t("chooseBottlingLabel")}
            </label>
            <input
              type="text"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setSelectedBottling(null);
              }}
              placeholder={t("bottlingPlaceholder")}
              className="mt-2 w-full rounded-md border border-border bg-background px-3 py-2 text-sm focus:border-primary focus:outline-none"
            />
            {searching && (
              <div className="mt-2 text-xs text-muted-foreground">{t("searching")}</div>
            )}
            {bottlings.length > 0 && !selectedBottling && (
              <ul className="mt-2 max-h-48 overflow-y-auto rounded-md border border-border bg-background">
                {bottlings.map((b) => (
                  <li key={b.id}>
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedBottling(b);
                        setQuery(b.name_kr ?? b.name);
                        setBottlings([]);
                      }}
                      className="block w-full px-3 py-2 text-left text-sm hover:bg-accent/40"
                    >
                      <div className="font-medium">{b.name_kr ?? b.name}</div>
                      <div className="text-xs text-muted-foreground">
                        {b.distillery_name_kr ?? b.distillery_name ?? t("distilleryUnknown")}
                      </div>
                    </button>
                  </li>
                ))}
              </ul>
            )}
            {query.trim().length > 0 && !searching && bottlings.length === 0 && !selectedBottling && (
              <div className="mt-2 text-xs text-muted-foreground">
                {t("emptyResults")}
                <a
                  href={`/contribute/bottling/new?name_kr=${encodeURIComponent(query.trim())}`}
                  className="text-primary hover:underline"
                  target="_blank"
                  rel="noopener"
                >
                  {t("registerNew")}
                </a>
              </div>
            )}
          </div>

          {saveError && (
            <div className="rounded-md border border-destructive/30 bg-destructive/10 p-3 text-xs text-destructive">
              {saveError}
            </div>
          )}

          <button
            type="button"
            onClick={save}
            disabled={!selectedBottling}
            className="inline-flex w-full items-center justify-center gap-2 rounded-md bg-primary py-3 text-sm font-medium text-primary-foreground disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Check className="size-4" /> {t("putOnShelf")}
          </button>
        </>
      )}

      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        capture="environment"
        onChange={onFilePick}
        className="hidden"
      />
    </div>
  );
}

function BottleGuide() {
  const t = useTranslations("collection.addPhoto");
  return (
    <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
      <svg
        viewBox="0 0 40 128"
        className="h-[75%] w-auto opacity-50"
        preserveAspectRatio="xMidYMid meet"
      >
        {/* 병목 */}
        <rect
          x="17"
          y="4"
          width="6"
          height="18"
          fill="none"
          stroke="white"
          strokeWidth="0.6"
          strokeDasharray="2 1.5"
          rx="1"
        />
        {/* 몸통 */}
        <path
          d="M14,22 Q12,27 12,32 L12,120 Q12,124 16,124 L24,124 Q28,124 28,120 L28,32 Q28,27 26,22 Z"
          fill="none"
          stroke="white"
          strokeWidth="0.6"
          strokeDasharray="2 1.5"
        />
      </svg>
      <div className="absolute bottom-4 left-1/2 -translate-x-1/2 rounded-md bg-black/50 px-3 py-1 text-[11px] text-white backdrop-blur">
        {t("guideHint")}
      </div>
    </div>
  );
}
