import { redirect } from "next/navigation";
import Link from "next/link";
import type { Metadata } from "next";
import { ChevronLeft } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { createClient } from "@/lib/supabase/server";
import { CommunityPostForm, type CommunityFormInitial } from "./community-post-form";
import type { CommunityCategory } from "@/lib/community/actions";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "community.new" });
  return { title: t("metaTitle") };
}

type SearchParams = Promise<{ edit?: string }>;

export default async function NewCommunityPostPage({ searchParams }: { searchParams: SearchParams }) {
  const { edit } = await searchParams;

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect(`/login?next=/community/new${edit ? `?edit=${edit}` : ""}`);

  let initial: CommunityFormInitial | null = null;
  const editId = edit && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(edit)
    ? edit
    : null;

  if (editId) {
    const { data } = await supabase
      .from("community_posts")
      .select("id, user_id, category, title, body")
      .eq("id", editId)
      .maybeSingle();
    const p = data as unknown as {
      id: string;
      user_id: string;
      category: CommunityCategory;
      title: string;
      body: string;
    } | null;
    if (!p) redirect("/community");
    if (p.user_id !== user.id) redirect(`/community/${editId}`);
    initial = { id: p.id, category: p.category, title: p.title, body: p.body };
  }

  const t = await getTranslations("community.new");

  return (
    <main className="mx-auto max-w-2xl px-4 py-10 sm:px-6">
      <Link
        href={editId ? `/community/${editId}` : "/community"}
        className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
      >
        <ChevronLeft className="size-3.5" />
        {editId ? t("backToPost") : t("backToList")}
      </Link>

      <h1 className="mt-6 font-serif text-3xl tracking-tight">
        {editId ? t("headingEdit") : t("headingNew")}
      </h1>
      <p className="mt-2 text-sm text-muted-foreground">
        {t("subtitle")}
      </p>

      <div className="mt-8 rounded-xl border border-border bg-card/40 p-6">
        <CommunityPostForm initial={initial} />
      </div>
    </main>
  );
}
