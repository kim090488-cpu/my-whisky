import { redirect } from "next/navigation";
import Link from "next/link";
import type { Metadata } from "next";
import { ChevronLeft } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { createClient } from "@/lib/supabase/server";
import { PostForm } from "./post-form";
import { loadTopTags } from "@/lib/tags/load-top-tags";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "post.new" });
  return { title: t("metaTitle") };
}

type SearchParams = Promise<{ bottling?: string }>;

export default async function NewPostPage({ searchParams }: { searchParams: SearchParams }) {
  const { bottling } = await searchParams;

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login?next=/posts/new");

  // 보틀 태그 prefill (whiskies/[id]에서 진입한 경우) + 태그 자동완성 병렬 로드
  let prefillBottling: { id: string; name: string; name_kr: string | null; distillery_name: string; distillery_name_kr: string | null } | null = null;
  const tagSuggestionsPromise = loadTopTags(supabase, 15);
  if (bottling) {
    const { data: b } = await supabase
      .from("bottling_card_stats")
      .select("id, name, name_kr, distillery_name, distillery_name_kr")
      .eq("id", bottling)
      .maybeSingle();
    if (b) prefillBottling = {
      id: b.id!,
      name: b.name!,
      name_kr: b.name_kr,
      distillery_name: b.distillery_name!,
      distillery_name_kr: b.distillery_name_kr,
    };
  }
  const tagSuggestions = await tagSuggestionsPromise;

  const t = await getTranslations("post.new");

  return (
    <main className="mx-auto max-w-2xl px-4 py-10 sm:px-6">
      <Link
        href="/me"
        className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
      >
        <ChevronLeft className="size-3.5" />
        {t("backToMe")}
      </Link>

      <h1 className="mt-6 font-serif text-3xl tracking-tight">{t("heading")}</h1>
      <p className="mt-2 text-sm text-muted-foreground">
        {t("subtitle")}
      </p>

      <div className="mt-8 rounded-xl border border-border bg-card/40 p-6">
        <PostForm userId={user.id} prefillBottling={prefillBottling} tagSuggestions={tagSuggestions} />
      </div>
    </main>
  );
}
