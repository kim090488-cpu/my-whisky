import Link from "next/link";
import { ChevronLeft } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { CompareClient } from "./compare-client";

export const dynamic = "force-dynamic";

export async function generateMetadata() {
  const t = await getTranslations("whiskyCompare");
  return {
    title: t("metaTitle"),
    description: t("metaDesc"),
  };
}

type SearchParams = Promise<{ a?: string; b?: string }>;

export default async function CompareWhiskiesPage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  const sp = await searchParams;
  const t = await getTranslations("whiskyCompare");
  return (
    <main className="mx-auto max-w-3xl px-4 py-8 sm:px-6">
      <Link
        href="/whiskies"
        className="inline-flex items-center gap-1 text-sm text-muted-foreground transition-colors hover:text-foreground"
      >
        <ChevronLeft className="size-3.5" />
        {t("backToCatalog")}
      </Link>

      <header className="mt-4 mb-6">
        <h1 className="font-serif text-3xl tracking-tight">{t("heading")}</h1>
        <p className="mt-1 text-sm text-muted-foreground">{t("subtitle")}</p>
      </header>

      <CompareClient initialA={sp.a ?? null} initialB={sp.b ?? null} />
    </main>
  );
}
