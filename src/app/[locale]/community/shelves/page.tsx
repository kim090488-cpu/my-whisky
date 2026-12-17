import Link from "next/link";
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { createClient } from "@/lib/supabase/server";
import { loadRecentPublicShelves } from "@/lib/shelves/load-public-shelves";
import { PublicShelfCard } from "@/components/shelves/public-shelf-card";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "shelf.publicList" });
  return {
    title: t("metaTitle"),
    description: t("metaDesc"),
    openGraph: {
      title: t("metaTitle"),
      description: t("ogDesc"),
    },
  };
}

type SearchParams = Promise<{ sort?: string }>;
type Sort = "recent" | "popular";

const PAGE_LIMIT = 24;

export default async function PublicShelvesPage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  const sp = await searchParams;
  const sort: Sort = sp.sort === "popular" ? "popular" : "recent";
  const t = await getTranslations("shelf.publicList");

  const supabase = await createClient();
  const shelves = await loadRecentPublicShelves(supabase, {
    limit: PAGE_LIMIT,
    sort,
  });

  return (
    <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
      <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-serif text-3xl tracking-tight sm:text-4xl">
            {t("title")}
          </h1>
          <p className="mt-2 text-sm text-muted-foreground">
            {t("subtitle")}
          </p>
        </div>
        <Link
          href="/me/collection/shelf"
          className="shrink-0 rounded-md border border-border bg-card px-3 py-1.5 text-xs text-primary transition-colors hover:border-primary/60"
        >
          {t("createMine")}
        </Link>
      </div>

      <nav className="mb-6 flex flex-wrap items-center gap-1 text-xs">
        <span className="mr-1 text-muted-foreground">{t("sortLabel")}</span>
        <SortChip href="/community/shelves" active={sort === "recent"} label={t("sortRecent")} />
        <SortChip
          href="/community/shelves?sort=popular"
          active={sort === "popular"}
          label={t("sortPopular")}
        />
      </nav>

      {shelves.length === 0 ? (
        <div className="rounded-xl border border-border bg-card/40 p-16 text-center">
          <p className="text-sm text-muted-foreground">
            {t("empty")}
          </p>
          <Link
            href="/me/collection/shelf"
            className="mt-3 inline-block text-sm text-primary hover:underline"
          >
            {t("emptyCta")}
          </Link>
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-x-3 gap-y-6 sm:grid-cols-3 lg:grid-cols-4">
          {shelves.map((s) => (
            <PublicShelfCard key={s.id} shelf={s} />
          ))}
        </div>
      )}
    </main>
  );
}

function SortChip({
  href,
  active,
  label,
}: {
  href: string;
  active: boolean;
  label: string;
}) {
  return (
    <Link
      href={href}
      className={
        "shrink-0 rounded-full px-2.5 py-1 transition-colors " +
        (active
          ? "bg-foreground text-background"
          : "border border-border bg-card/40 text-foreground/70 hover:border-foreground/30 hover:bg-card")
      }
    >
      {label}
    </Link>
  );
}
