import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { createClient } from "@/lib/supabase/server";
import { DistilleryForm, type DistilleryFormDefaults } from "../../new/distillery-form";

export const dynamic = "force-dynamic";

export async function generateMetadata() {
  const t = await getTranslations("contribute.distillery");
  return { title: t("editMetaTitle") };
}

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default async function EditDistilleryPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  if (!UUID_RE.test(id)) notFound();

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect(`/login?next=/contribute/distillery/${id}/edit`);

  const { data } = await supabase
    .from("distilleries")
    .select("id, name, name_kr, country, region, status, founded_year, closed_year, website, description")
    .eq("id", id)
    .maybeSingle();
  if (!data) notFound();

  const defaults = data as unknown as DistilleryFormDefaults;
  const t = await getTranslations("contribute.distillery");

  return (
    <main className="mx-auto max-w-xl px-4 py-8">
      <Link href={`/distilleries/${id}`} className="text-sm text-neutral-500 hover:text-neutral-300">
        {t("editBackToDistillery")}
      </Link>
      <h1 className="mt-3 text-2xl font-semibold">{t("editHeading")}</h1>
      <p className="mt-1 text-sm text-neutral-500">{t("editSubtitle")}</p>
      <div className="mt-8">
        <DistilleryForm distilleryId={id} defaults={defaults} />
      </div>
    </main>
  );
}
