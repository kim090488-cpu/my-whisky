import { getTranslations } from "next-intl/server";
import { FlavorRadar, type FlavorValues } from "@/components/social/flavor-radar";

export type FlavorProfileData = {
  avg_sweetness: number | null;
  avg_smokiness: number | null;
  avg_fruitiness: number | null;
  avg_spiciness: number | null;
  avg_smoothness: number | null;
  avg_complexity: number | null;
  avg_finish_length: number | null;
  total_reviews?: number;
};

const SUMMARY_AXES = [
  { key: "avg_sweetness",     labelKey: "sweetness" as const },
  { key: "avg_smokiness",     labelKey: "smokiness" as const },
  { key: "avg_spiciness",     labelKey: "spiciness" as const },
  { key: "avg_finish_length", labelKey: "finish" as const },
  { key: "avg_complexity",    labelKey: "complexity" as const },
  { key: "avg_smoothness",    labelKey: "smoothness" as const },
] as const satisfies readonly { key: keyof FlavorProfileData; labelKey: string }[];

export async function FlavorProfile({ data }: { data: FlavorProfileData }) {
  const t = await getTranslations("whisky.detail.flavorProfile");
  const values: FlavorValues = {
    sweetness:     data.avg_sweetness,
    smokiness:     data.avg_smokiness,
    fruitiness:    data.avg_fruitiness,
    spiciness:     data.avg_spiciness,
    smoothness:    data.avg_smoothness,
    complexity:    data.avg_complexity,
    finish_length: data.avg_finish_length,
  };
  const hasAny = Object.values(values).some((v) => v !== null);
  const reviews = data.total_reviews ?? 0;
  const lowSample = hasAny && reviews > 0 && reviews < 3;

  return (
    <section className="mt-10 rounded-2xl border border-border bg-card/40 p-6 sm:p-8">
      <header className="mb-4">
        <h2 className="font-serif text-2xl tracking-tight">{t("title")}</h2>
        <p className="mt-1 text-xs text-muted-foreground">
          {hasAny
            ? t("withReviews", { count: reviews.toLocaleString() })
            : t("withoutReviews")}
        </p>
        {lowSample && (
          <p className="mt-1 text-xs text-amber-300/80">
            {t("lowSample")}
          </p>
        )}
      </header>

      <div className="flex flex-col items-center gap-6 sm:flex-row sm:items-start sm:gap-10">
        <div className="w-full max-w-[320px] shrink-0">
          {hasAny ? (
            <FlavorRadar values={values} size={320} showValueLabels />
          ) : (
            <div className="grid aspect-square place-items-center rounded-lg border border-dashed border-border/60 text-xs text-muted-foreground">
              {t("noData")}
            </div>
          )}
        </div>

        <div className="grid grid-cols-2 gap-x-6 gap-y-2 text-sm sm:flex-1">
          {SUMMARY_AXES.map((axis) => {
            const v = data[axis.key];
            return (
              <div key={axis.key} className="flex items-baseline justify-between">
                <span className="text-foreground/80">{t(`axes.${axis.labelKey}`)}</span>
                <span
                  className={`tabular-nums ${v === null ? "text-muted-foreground/60" : "text-amber-300"}`}
                >
                  {v === null ? "—" : v.toFixed(1)}
                </span>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
