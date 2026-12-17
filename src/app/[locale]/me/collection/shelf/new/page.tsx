import Link from "next/link";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { createClient } from "@/lib/supabase/server";
import { createShelf } from "@/lib/shelves/actions";
import { SHELF_THEMES, SHELF_THEME_LIST } from "@/lib/shelves/theme";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "collection" });
  return { title: t("metaTitleNewShelf") };
}

export default async function NewShelfPage() {
  const t = await getTranslations("collection.shelfNew");
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login?next=/me/collection/shelf/new");

  return (
    <main className="mx-auto max-w-md px-4 py-8">
      <Link href="/me/collection/shelf" className="text-sm text-muted-foreground hover:text-foreground">
        {t("backToShelves")}
      </Link>
      <h1 className="mt-3 font-serif text-2xl tracking-tight">{t("heading")}</h1>

      <form action={createShelf} className="mt-6 space-y-6">
        <div>
          <label htmlFor="name" className="text-xs font-medium text-muted-foreground">
            {t("nameLabel")}
          </label>
          <input
            id="name"
            name="name"
            type="text"
            required
            maxLength={40}
            placeholder={t("namePlaceholder")}
            className="mt-2 w-full rounded-md border border-border bg-background px-3 py-2 text-sm focus:border-primary focus:outline-none"
          />
        </div>

        <div>
          <div className="text-xs font-medium text-muted-foreground">{t("themeLabel")}</div>
          <div className="mt-2 grid grid-cols-2 gap-3">
            {SHELF_THEME_LIST.map((theme, idx) => {
              const spec = SHELF_THEMES[theme];
              return (
                <label
                  key={theme}
                  className={`relative cursor-pointer overflow-hidden rounded-xl border ${spec.thumbContainerCls} p-4 transition-all hover:brightness-110`}
                >
                  <input
                    type="radio"
                    name="theme"
                    value={theme}
                    defaultChecked={idx === 0}
                    className="peer sr-only"
                  />
                  <div className="peer-checked:ring-2 peer-checked:ring-primary absolute inset-0 rounded-xl ring-inset" />
                  <div className="text-center">
                    <div className="text-2xl">{spec.emoji}</div>
                    <div className="mt-1 text-sm font-medium">{spec.label}</div>
                    <div className="mt-1 text-[10px] text-muted-foreground">
                      {spec.description}
                    </div>
                  </div>
                </label>
              );
            })}
          </div>
        </div>

        <label className="flex items-center gap-2 rounded-md border border-border bg-card/40 p-3 text-sm">
          <input
            type="checkbox"
            name="is_public"
            value="1"
            defaultChecked
            className="size-4 accent-primary"
          />
          <span>{t("publicLabel")}</span>
        </label>

        <button
          type="submit"
          className="w-full rounded-md bg-primary py-3 text-sm font-medium text-primary-foreground"
        >
          {t("create")}
        </button>
      </form>
    </main>
  );
}
