import type { Metadata } from "next";
import { Sparkles } from "lucide-react";
import { getTranslations } from "next-intl/server";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "changelog" });
  return {
    title: t("metaTitle"),
    description: t("metaDescription"),
  };
}

type Entry = {
  date: string;
  highlightKeys: string[];
  tag?: "major" | "minor" | "fix";
};

// 날짜·태그·하이라이트 개수만 코드에 고정 — 텍스트는 번역 파일에서
const ENTRIES: Entry[] = [
  { date: "2026-12-09", tag: "major", highlightKeys: ["h1", "h2", "h3", "h4", "h5", "h6", "h7"] },
  { date: "2026-12-08", tag: "major", highlightKeys: ["h1", "h2", "h3", "h4", "h5", "h6", "h7"] },
  { date: "2026-12-05", tag: "minor", highlightKeys: ["h1", "h2", "h3"] },
  { date: "2026-09-29", tag: "major", highlightKeys: ["h1", "h2", "h3", "h4"] },
  { date: "2026-07-25", tag: "major", highlightKeys: ["h1", "h2", "h3", "h4", "h5"] },
  { date: "2026-06-29", tag: "major", highlightKeys: ["h1", "h2", "h3"] },
];

const TAG_CLS: Record<NonNullable<Entry["tag"]>, string> = {
  major: "border-amber-400/40 bg-amber-400/10 text-amber-300",
  minor: "border-border bg-card/60 text-muted-foreground",
  fix: "border-border bg-card/60 text-muted-foreground",
};

export default async function ChangelogPage() {
  const t = await getTranslations("changelog");

  return (
    <main className="mx-auto max-w-3xl px-4 py-12 sm:py-16">
      <header className="mb-12">
        <p className="text-xs font-medium uppercase tracking-[0.2em] text-muted-foreground">
          {t("eyebrow")}
        </p>
        <h1 className="mt-3 font-serif text-4xl tracking-tight sm:text-5xl">
          {t("heading")}
        </h1>
        <p className="mt-4 text-base text-muted-foreground">
          {t("intro")}
        </p>
      </header>

      <div className="space-y-10">
        {ENTRIES.map((entry) => (
          <article key={entry.date} className="rounded-xl border border-border bg-card/30 p-6 sm:p-7">
            <header className="flex flex-wrap items-center gap-3 border-b border-border/60 pb-4">
              <time className="font-mono text-xs text-muted-foreground">{entry.date}</time>
              {entry.tag && (
                <span className={`rounded-full border px-2 py-0.5 text-[10px] font-medium uppercase tracking-wider ${TAG_CLS[entry.tag]}`}>
                  {t(`tags.${entry.tag}`)}
                </span>
              )}
              <h2 className="w-full font-serif text-xl tracking-tight text-foreground sm:w-auto sm:flex-1">
                {t(`entries.${entry.date}.title`)}
              </h2>
            </header>
            <ul className="mt-4 space-y-2 text-sm leading-7 text-muted-foreground">
              {entry.highlightKeys.map((h) => (
                <li key={h} className="flex items-start gap-2">
                  <Sparkles className="mt-1.5 size-3 shrink-0 text-amber-400/60" />
                  <span>{t(`entries.${entry.date}.${h}`)}</span>
                </li>
              ))}
            </ul>
          </article>
        ))}
      </div>
    </main>
  );
}
