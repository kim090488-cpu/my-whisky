import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { createClient } from "@/lib/supabase/server";
import { NotificationSettingsForm } from "./settings-form";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "notifications" });
  return { title: t("metaTitle") };
}

export default async function NotificationSettingsPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login?next=/me/notifications");

  const { data: profile } = await supabase
    .from("profiles")
    .select("notify_like, notify_comment, notify_follow")
    .eq("id", user.id)
    .maybeSingle();

  const t = await getTranslations("notifications");

  return (
    <main className="mx-auto max-w-xl px-4 py-8">
      <Link href="/me" className="text-sm text-muted-foreground hover:text-foreground">
        {t("backToMe")}
      </Link>
      <h1 className="mt-3 text-2xl font-semibold">{t("heading")}</h1>
      <p className="mt-1 text-sm text-muted-foreground">
        {t("desc")}
      </p>

      <div className="mt-8">
        <NotificationSettingsForm
          initial={{
            notify_like: profile?.notify_like ?? true,
            notify_comment: profile?.notify_comment ?? true,
            notify_follow: profile?.notify_follow ?? true,
          }}
        />
      </div>
    </main>
  );
}
