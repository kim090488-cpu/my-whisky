import Link from "next/link";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { ChevronLeft } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { createClient } from "@/lib/supabase/server";
import { NoteStarter } from "./note-starter";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "tasting.new" });
  return { title: t("metaTitle") };
}

export default async function NewTastingPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login?next=/tastings/new");

  const t = await getTranslations("tasting.new");

  return (
    <main className="mx-auto max-w-3xl px-4 py-8 sm:px-6">
      <Link
        href="/tastings"
        className="inline-flex items-center gap-1 text-sm text-muted-foreground transition-colors hover:text-foreground"
      >
        <ChevronLeft className="size-3.5" />
        {t("backToList")}
      </Link>

      <header className="mt-4 mb-8">
        <h1 className="font-serif text-3xl tracking-tight">{t("heading")}</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          {t("desc")}
        </p>
      </header>

      <NoteStarter userId={user.id} />
    </main>
  );
}
