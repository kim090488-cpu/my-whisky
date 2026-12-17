import type { Metadata } from "next";
import { redirect } from "next/navigation";
import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { createClient } from "@/lib/supabase/server";
import { DeleteAccountForm } from "./delete-form";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "settings.deleteAccount" });
  return { title: t("metaTitle") };
}

export default async function DeleteAccountPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const { data: profile } = await supabase
    .from("profiles")
    .select("username")
    .eq("id", user.id)
    .maybeSingle();

  const username = profile?.username ?? user.email ?? "";

  const t = await getTranslations("settings.deleteAccount");
  const tSettings = await getTranslations("settings");

  return (
    <main className="mx-auto max-w-2xl px-4 py-10 sm:px-6 lg:py-14">
      <nav className="mb-6 text-xs text-muted-foreground">
        <Link href="/me" className="hover:text-foreground">
          {tSettings("myProfile")}
        </Link>{" "}
        · {t("crumb")}
      </nav>

      <h1 className="font-serif text-3xl tracking-tight">{t("heading")}</h1>
      <p className="mt-3 text-sm text-muted-foreground">
        {t("desc")}
      </p>

      <section className="mt-8 rounded-xl border border-rose-500/30 bg-rose-500/5 p-5 text-sm">
        <h2 className="text-sm font-semibold text-rose-300">{t("deletedTitle")}</h2>
        <ul className="mt-3 space-y-1.5 text-foreground/85">
          <li>{t("deleted1")}</li>
          <li>{t("deleted2")}</li>
          <li>{t("deleted3")}</li>
          <li>{t("deleted4")}</li>
          <li>{t("deleted5")}</li>
          <li>{t("deleted6")}</li>
          <li>{t("deleted7")}</li>
        </ul>
      </section>

      <section className="mt-4 rounded-xl border border-border bg-card/40 p-5 text-sm">
        <h2 className="text-sm font-semibold text-foreground">{t("retainedTitle")}</h2>
        <ul className="mt-3 space-y-1.5 text-muted-foreground">
          <li>{t("retained1")}</li>
          <li>{t("retained2")}</li>
        </ul>
      </section>

      <DeleteAccountForm username={username} />
    </main>
  );
}
