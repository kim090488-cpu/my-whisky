import type { ShelfTheme } from "@/types/database";

export type ShelfThemeSpec = {
  label: string;
  emoji: string;
  description: string;
  containerBorder: string;
  containerGradient: readonly [string, string, ...string[]];
  plankGradient: readonly [string, string, ...string[]];
};

export const SHELF_THEMES: Record<ShelfTheme, ShelfThemeSpec> = {
  wood: {
    label: "홈바",
    emoji: "🪵",
    description: "나무 선반, 따뜻한 홈바 분위기",
    containerBorder: "rgba(69, 26, 3, 0.4)",
    containerGradient: ["#292524", "rgba(69, 26, 3, 0.15)", "#1c1917"],
    plankGradient: ["rgba(69, 26, 3, 0.9)", "#451a03", "#0c0a09"],
  },
  glass: {
    label: "유리 진열장",
    emoji: "🪟",
    description: "투명한 유리 캐비넷, 쇼케이스 느낌",
    containerBorder: "rgba(12, 74, 110, 0.3)",
    containerGradient: ["rgba(8, 47, 73, 0.2)", "#0c0a09"],
    plankGradient: ["rgba(12, 74, 110, 0.6)", "#082f49", "#0c0a09"],
  },
  modern: {
    label: "모던 미니멀",
    emoji: "⚪",
    description: "뉴트럴 톤, 깔끔한 모던 인테리어",
    containerBorder: "#262626",
    containerGradient: ["#171717", "#0a0a0a"],
    plankGradient: ["#404040", "#262626", "#0a0a0a"],
  },
  vintage: {
    label: "빈티지 호텔 바",
    emoji: "🌿",
    description: "딥 그린 + 골드 액센트, 올드 호텔 바",
    containerBorder: "rgba(2, 44, 34, 0.5)",
    containerGradient: ["rgba(2, 44, 34, 0.4)", "#0c0a09", "#0c0a09"],
    plankGradient: ["rgba(113, 63, 18, 0.8)", "#451a03", "#0c0a09"],
  },
};

export const SHELF_THEME_LIST: ShelfTheme[] = ["wood", "glass", "modern", "vintage"];
