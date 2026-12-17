import { getTranslations } from "next-intl/server";

const AXES = [
  { key: "avg_sweetness",     labelKey: "sweetness" as const },
  { key: "avg_smokiness",     labelKey: "smokiness" as const },
  { key: "avg_fruitiness",    labelKey: "fruitiness" as const },
  { key: "avg_spiciness",     labelKey: "spiciness" as const },
  { key: "avg_smoothness",    labelKey: "smoothness" as const },
  { key: "avg_complexity",    labelKey: "complexity" as const },
  { key: "avg_finish_length", labelKey: "finishLength" as const },
] as const;

const THRESHOLD = 7;
const MAX_TAGS = 3;

export type FlavorHighlightsData = {
  avg_sweetness: number | null;
  avg_smokiness: number | null;
  avg_fruitiness: number | null;
  avg_spiciness: number | null;
  avg_smoothness: number | null;
  avg_complexity: number | null;
  avg_finish_length: number | null;
};

export async function FlavorHighlights({ data }: { data: FlavorHighlightsData }) {
  const t = await getTranslations("whisky.detail.flavorHighlights");
  const scored: { label: string; value: number }[] = [];
  for (const axis of AXES) {
    const v = data[axis.key];
    if (typeof v === "number" && v >= THRESHOLD) {
      scored.push({ label: t(axis.labelKey), value: v });
    }
  }
  scored.sort((a, b) => b.value - a.value);
  const tags = scored.slice(0, MAX_TAGS);
  if (tags.length === 0) return null;

  return (
    <div className="mt-3 flex flex-wrap gap-1.5">
      {tags.map((tag) => (
        <span
          key={tag.label}
          className="inline-flex items-baseline gap-1 rounded-full border border-amber-400/40 bg-amber-400/10 px-2 py-0.5 text-[11px] text-amber-300"
          title={`${tag.label} · ${tag.value.toFixed(1)}/10`}
        >
          {tag.label}
          <span className="text-[9px] tabular-nums text-amber-300/60">
            {tag.value.toFixed(1)}
          </span>
        </span>
      ))}
    </div>
  );
}
