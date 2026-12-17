import Link from "next/link";
import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { createClient } from "@/lib/supabase/server";
import { ProfileEditForm } from "./profile-edit-form";

export const dynamic = "force-dynamic";

export default async function MeEditPage() {
  const t = await getTranslations("me");
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login?next=/me/edit");

  const { data: profile } = await supabase
    .from("profiles")
    .select("username, display_name, bio")
    .eq("id", user.id)
    .maybeSingle();

  return (
    <main className="mx-auto max-w-xl px-4 py-8">
      <Link href="/me" className="text-sm text-neutral-500 hover:text-neutral-300">
        {t("backToMe")}
      </Link>
      <h1 className="mt-3 text-2xl font-semibold">{t("edit.heading")}</h1>
      <p className="mt-1 text-sm text-neutral-500">
        {t.rich("edit.desc", {
          path: (chunks) => <span className="text-neutral-300">{chunks}</span>,
        })}
      </p>

      <div className="mt-8">
        <ProfileEditForm
          initial={{
            username: profile?.username ?? "",
            display_name: profile?.display_name ?? "",
            bio: profile?.bio ?? "",
          }}
        />
      </div>
    </main>
  );
}
