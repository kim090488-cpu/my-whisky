import type { Metadata } from "next";
import { redirect } from "next/navigation";
import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { createClient } from "@/lib/supabase/server";
import { ChangePasswordForm } from "./change-form";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "settings.password" });
  return { title: t("metaTitle") };
}

type Props = {
  searchParams: Promise<{ from?: string }>;
};

export default async function ChangePasswordPage({ searchParams }: Props) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const sp = await searchParams;
  const fromRecovery = sp.from === "recovery";

  const t = await getTranslations("settings.password");
  const tCommon = await getTranslations("settings");

  return (
    <main className="mx-auto max-w-md px-4 py-10 sm:px-6 lg:py-14">
      <nav className="mb-6 text-xs text-muted-foreground">
        <Link href="/me" className="hover:text-foreground">
          {tCommon("myProfile")}
        </Link>{" "}
        · {fromRecovery ? t("crumbReset") : t("crumbChange")}
      </nav>

      <h1 className="font-serif text-3xl tracking-tight">
        {fromRecovery ? t("headingReset") : t("headingChange")}
      </h1>
      <p className="mt-3 text-sm text-muted-foreground">
        {fromRecovery ? t("descReset") : t("descChange")}
      </p>

      <div className="mt-8 rounded-xl border border-border bg-card/50 p-6 shadow-lg shadow-black/10">
        <ChangePasswordForm />
      </div>
    </main>
  );
}
