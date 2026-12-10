import type { ShelfTheme } from "@/types/database";

export type ShelfThemeSpec = {
  label: string;
  emoji: string;
  description: string;
  // 선반장 전체 컨테이너
  containerCls: string;
  // 선반 나무판 (가로 bar)
  plankCls: string;
  // 썸네일 미리보기용 (작은 스케일)
  thumbContainerCls: string;
};

export const SHELF_THEMES: Record<ShelfTheme, ShelfThemeSpec> = {
  wood: {
    label: "홈바",
    emoji: "🪵",
    description: "나무 선반, 따뜻한 홈바 분위기",
    containerCls:
      "border-amber-950/40 bg-gradient-to-b from-stone-900 via-amber-950/15 to-stone-950 shadow-inner shadow-black/40",
    plankCls:
      "bg-gradient-to-b from-amber-950/90 via-amber-950 to-stone-950 shadow-[0_4px_8px_rgba(0,0,0,0.5)]",
    thumbContainerCls:
      "border-amber-950/40 bg-gradient-to-b from-stone-900 via-amber-950/20 to-stone-950",
  },
  glass: {
    label: "유리 진열장",
    emoji: "🪟",
    description: "투명한 유리 캐비넷, 쇼케이스 느낌",
    containerCls:
      "border-sky-900/30 bg-gradient-to-b from-sky-950/20 to-stone-950 shadow-inner shadow-sky-950/30",
    plankCls:
      "bg-gradient-to-b from-sky-900/60 via-sky-950 to-stone-950 shadow-[0_4px_8px_rgba(0,0,0,0.4)]",
    thumbContainerCls:
      "border-sky-900/30 bg-gradient-to-b from-sky-950/30 to-stone-950",
  },
  modern: {
    label: "모던 미니멀",
    emoji: "⚪",
    description: "뉴트럴 톤, 깔끔한 모던 인테리어",
    containerCls:
      "border-neutral-800 bg-gradient-to-b from-neutral-900 to-neutral-950",
    plankCls:
      "bg-gradient-to-b from-neutral-700 via-neutral-800 to-neutral-950 shadow-[0_3px_6px_rgba(0,0,0,0.4)]",
    thumbContainerCls:
      "border-neutral-800 bg-gradient-to-b from-neutral-900 to-neutral-950",
  },
  vintage: {
    label: "빈티지 호텔 바",
    emoji: "🌿",
    description: "딥 그린 + 골드 액센트, 올드 호텔 바",
    containerCls:
      "border-emerald-950/50 bg-gradient-to-b from-emerald-950/40 via-stone-950 to-stone-950 shadow-inner shadow-emerald-950/30",
    plankCls:
      "bg-gradient-to-b from-yellow-900/80 via-amber-950 to-stone-950 shadow-[0_4px_8px_rgba(0,0,0,0.5)]",
    thumbContainerCls:
      "border-emerald-950/50 bg-gradient-to-b from-emerald-950/40 via-stone-950 to-stone-950",
  },
};

export const SHELF_THEME_LIST: ShelfTheme[] = ["wood", "glass", "modern", "vintage"];
