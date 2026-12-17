// 뱃지 라벨/설명은 번역 리소스(labels.badges / labels.badgeDescriptions) 사용.
// 코드와 이모지는 DB에 의존하지 않는 로컬 메타.
import { i18n } from "@/lib/i18n";

export type BadgeMeta = { label: string; emoji: string; description: string };

const EMOJI: Record<string, string> = {
  first_note:            "🥃",
  ten_notes:             "📝",
  fifty_notes:           "🏆",
  century_notes:         "👑",
  first_follower:        "❤️",
  ten_followers:         "⭐",
  first_moment:          "📷",
  ten_moments:           "📸",
  first_collection:      "📦",
  collector_ten:         "🏛",
  first_community_post:  "💬",
  community_regular:     "🗣",
  first_edit:            "✏️",
  curator_ten:           "🎨",
};

/** 등록된 badge 코드 목록 (BADGE_META 키 셋과 동일). */
export const BADGE_CODES = Object.freeze(Object.keys(EMOJI));

/** 런타임마다 현재 locale로 라벨을 꺼낸다. 리렌더가 필요한 곳은 호출부에서 다시 조회해야 함. */
export const BADGE_META: Record<string, BadgeMeta> = new Proxy(
  {} as Record<string, BadgeMeta>,
  {
    get: (_t, code: string) => {
      if (!EMOJI[code]) return undefined;
      return {
        emoji: EMOJI[code],
        label: i18n.t(`labels.badges.${code}`),
        description: i18n.t(`labels.badgeDescriptions.${code}`),
      };
    },
    has: (_t, code: string) => typeof code === "string" && !!EMOJI[code],
    ownKeys: () => BADGE_CODES as string[],
    getOwnPropertyDescriptor: (_t, code: string) => {
      if (!EMOJI[code as string]) return undefined;
      return { enumerable: true, configurable: true };
    },
  },
);
