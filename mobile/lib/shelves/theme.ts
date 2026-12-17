import { i18n } from "@/lib/i18n";
import type { ShelfTheme } from "@/types/database";

export type ShelfThemeSpec = {
  label: string;
  emoji: string;
  description: string;
  containerBorder: string;
  containerGradient: readonly [string, string, ...string[]];
  plankGradient: readonly [string, string, ...string[]];
};

type Visual = Omit<ShelfThemeSpec, "label" | "description">;

const VISUAL: Record<ShelfTheme, Visual> = {
  wood: {
    emoji: "🪵",
    containerBorder: "rgba(69, 26, 3, 0.4)",
    containerGradient: ["#292524", "rgba(69, 26, 3, 0.15)", "#1c1917"],
    plankGradient: ["rgba(69, 26, 3, 0.9)", "#451a03", "#0c0a09"],
  },
  glass: {
    emoji: "🪟",
    containerBorder: "rgba(12, 74, 110, 0.3)",
    containerGradient: ["rgba(8, 47, 73, 0.2)", "#0c0a09"],
    plankGradient: ["rgba(12, 74, 110, 0.6)", "#082f49", "#0c0a09"],
  },
  modern: {
    emoji: "⚪",
    containerBorder: "#262626",
    containerGradient: ["#171717", "#0a0a0a"],
    plankGradient: ["#404040", "#262626", "#0a0a0a"],
  },
  vintage: {
    emoji: "🌿",
    containerBorder: "rgba(2, 44, 34, 0.5)",
    containerGradient: ["rgba(2, 44, 34, 0.4)", "#0c0a09", "#0c0a09"],
    plankGradient: ["rgba(113, 63, 18, 0.8)", "#451a03", "#0c0a09"],
  },
};

/** 현재 locale 기준 label/description을 포함한 spec. Proxy를 거치지 않고
 *  시각적 속성은 매번 같지만 label/description만 i18n에서 다시 뽑음. */
export const SHELF_THEMES: Record<ShelfTheme, ShelfThemeSpec> = new Proxy(
  {} as Record<ShelfTheme, ShelfThemeSpec>,
  {
    get: (_t, key: string) => {
      const v = VISUAL[key as ShelfTheme];
      if (!v) return undefined;
      return {
        ...v,
        label: i18n.t(`labels.shelfThemes.${key}.label`),
        description: i18n.t(`labels.shelfThemes.${key}.description`),
      };
    },
  },
);

export const SHELF_THEME_LIST: ShelfTheme[] = ["wood", "glass", "modern", "vintage"];
