import Link from "next/link";
import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { createClient } from "@/lib/supabase/server";
import { DistilleryForm } from "./distillery-form";

export const dynamic = "force-dynamic";

export async function generateMetadata() {
  const t = await getTranslations("contribute.distillery");
  return { title: t("metaTitle") };
}

export default async function NewDistilleryPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login?next=/contribute/distillery/new");

  const t = await getTranslations("contribute.distillery");

  return (
    <main className="mx-auto max-w-xl px-4 py-8">
      <Link href="/distilleries" className="text-sm text-neutral-500 hover:text-neutral-300">
        {t("backToList")}
      </Link>
      <h1 className="mt-3 text-2xl font-semibold">{t("heading")}</h1>
      <p className="mt-1 text-sm text-neutral-500">{t("subtitle")}</p>
      <div className="mt-8">
        <DistilleryForm />
      </div>
    </main>
  );
}
