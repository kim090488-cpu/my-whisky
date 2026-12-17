import Link from "next/link";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { createClient } from "@/lib/supabase/server";
import { AddPhotoCapture } from "./_capture";

export const dynamic = "force-dynamic";
export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "collection" });
  return { title: t("metaTitleAddPhoto") };
}

type SearchParams = Promise<{ shelf_id?: string }>;

export default async function AddPhotoPage({ searchParams }: { searchParams: SearchParams }) {
  const t = await getTranslations("collection.addPhoto");
  const sp = await searchParams;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login?next=/me/collection/add-photo");

  // 유저의 선반 목록 (shelf 선택용)
  const { data: shelves } = await supabase
    .from("collection_shelves")
    .select("id, name, theme")
    .eq("user_id", user.id)
    .order("sort_order")
    .order("created_at");

  // ?shelf_id= 로 지정된 선반 (없으면 "기본")
  const preselectShelfId = sp.shelf_id ?? "base";

  return (
    <main className="mx-auto max-w-md px-4 py-6">
      <Link href="/me/collection/shelf" className="text-sm text-muted-foreground hover:text-foreground">
        {t("backToShelves")}
      </Link>
      <h1 className="mt-3 font-serif text-2xl tracking-tight">{t("heading")}</h1>
      <p className="mt-1 text-sm text-muted-foreground">
        {t("subtitle")}
      </p>
      <div className="mt-6">
        <AddPhotoCapture
          userId={user.id}
          shelves={shelves ?? []}
          preselectShelfId={preselectShelfId}
        />
      </div>
    </main>
  );
}
