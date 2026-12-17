import Link from "next/link";
import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { createClient } from "@/lib/supabase/server";
import { BottlingForm } from "./bottling-form";

export const dynamic = "force-dynamic";

export async function generateMetadata() {
  const t = await getTranslations("contribute.bottling");
  return { title: t("metaTitle") };
}

type SearchParams = Promise<{ distillery_id?: string; name_kr?: string }>;

export default async function NewBottlingPage({ searchParams }: { searchParams: SearchParams }) {
  const sp = await searchParams;
  const preselect = sp.distillery_id ?? "";
  const prefillNameKr = sp.name_kr ?? "";

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    const next = new URLSearchParams();
    if (preselect) next.set("distillery_id", preselect);
    if (prefillNameKr) next.set("name_kr", prefillNameKr);
    const qs = next.toString();
    redirect(`/login?next=/contribute/bottling/new${qs ? `?${qs}` : ""}`);
  }

  const t = await getTranslations("contribute.bottling");

  // 증류소 목록 (~57개 → 단순 select)
  const { data: distilleries } = await supabase
    .from("distilleries")
    .select("id, name, name_kr, country, region")
    .order("country")
    .order("name");

  return (
    <main className="mx-auto max-w-xl px-4 py-8">
      <Link href="/whiskies" className="text-sm text-neutral-500 hover:text-neutral-300">
        {t("backToCatalog")}
      </Link>
      <h1 className="mt-3 text-2xl font-semibold">{t("heading")}</h1>
      <p className="mt-1 text-sm text-neutral-500">
        {t("distilleryHintPrefix")}
        <Link href="/contribute/distillery/new" className="text-amber-300 hover:underline">
          {t("distilleryHintLink")}
        </Link>
        {t("distilleryHintSuffix")}
      </p>
      <div className="mt-8">
        <BottlingForm
          distilleries={distilleries ?? []}
          preselectId={preselect}
          prefillNameKr={prefillNameKr}
        />
      </div>
    </main>
  );
}
