import { getTranslations } from "next-intl/server";
import type { TasteProfile, TasteTagTone } from "@/lib/tastings/taste-profile";

const TONE_CLASS: Record<TasteTagTone, string> = {
  amber:   "border-amber-400/40 bg-amber-400/10 text-amber-300",
  emerald: "border-emerald-400/40 bg-emerald-400/10 text-emerald-300",
  rose:    "border-rose-400/40 bg-rose-400/10 text-rose-300",
  sky:     "border-sky-400/40 bg-sky-400/10 text-sky-300",
};

export async function TasteProfileChips({
  profile,
  emptyMessage,
}: {
  profile: TasteProfile;
  emptyMessage?: string;
}) {
  if (profile.total === 0) return null;

  if (profile.tags.length === 0) {
    if (!emptyMessage) return null;
    return <p className="text-xs text-muted-foreground/70">{emptyMessage}</p>;
  }

  const tTag = await getTranslations("labels.tasteTags");
  const tHint = await getTranslations("labels.tasteTagHints");

  const translate = (
    key: string | undefined,
    t: (k: string, v?: Record<string, string | number>) => string,
    fallback: string,
    values?: Record<string, string | number>,
  ): string => {
    if (!key) return fallback;
    try {
      return t(key, values);
    } catch {
      return fallback;
    }
  };

  return (
    <div className="flex flex-wrap gap-1.5">
      {profile.tags.map((tag) => {
        const label = translate(tag.labelKey, tTag, tag.label, tag.labelValues);
        const hint = translate(tag.hintKey, tHint, tag.hint, tag.hintValues);
        return (
          <span
            key={tag.key}
            title={hint}
            className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] ${TONE_CLASS[tag.tone]}`}
          >
            {label}
          </span>
        );
      })}
    </div>
  );
}
