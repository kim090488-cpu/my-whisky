import Link from "next/link";
import { redirect } from "next/navigation";
import { getTranslations, getLocale } from "next-intl/server";
import { createClient } from "@/lib/supabase/server";
import { COUNTRY_FLAG, formatAge, formatAbv } from "@/lib/format";
import { removeFromCollection as _removeFromCollection } from "@/lib/collection/actions";
import type { WhiskyCountry } from "@/types/database";

const removeFromCollection = _removeFromCollection as unknown as (fd: FormData) => Promise<void>;

export const dynamic = "force-dynamic";

export default async function MyCollectionPage() {
  const t = await getTranslations("collection");
  const tCollection = await getTranslations("labels.collection");
  const locale = await getLocale();
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const { data: items } = await supabase
    .from("collection_items")
    .select(`
      id, status, quantity, purchase_price, purchase_date, notes,
      bottling:bottlings(
        id, name, name_kr, age_years, abv,
        distillery:distilleries(name, name_kr, country, region)
      )
    `)
    .eq("user_id", user.id)
    .order("created_at", { ascending: false });

  return (
    <main className="mx-auto max-w-4xl px-4 py-8">
      <Link href="/me" className="text-sm text-neutral-500 hover:text-neutral-300">
        {t("backToMe")}
      </Link>
      <div className="mt-3 flex items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold">{t("list.heading")}</h1>
          <p className="mt-1 text-sm text-neutral-500">{t("list.count", { count: items?.length ?? 0 })}</p>
        </div>
        <Link
          href="/me/collection/shelf"
          className="shrink-0 rounded-md border border-border bg-card px-3 py-1.5 text-xs text-muted-foreground transition-colors hover:border-primary/60 hover:text-foreground"
        >
          {t("list.viewShelves")}
        </Link>
      </div>

      <ul className="mt-6 space-y-2">
        {items?.map((it) => {
          const b = Array.isArray(it.bottling) ? it.bottling[0] : it.bottling;
          const d = b && (Array.isArray(b.distillery) ? b.distillery[0] : b.distillery);
          return (
            <li
              key={it.id}
              className="flex items-center gap-3 rounded-md border border-neutral-900 bg-neutral-950 p-3"
            >
              <span className="rounded bg-neutral-800 px-2 py-0.5 text-xs">
                {tCollection(it.status)}
              </span>
              {b && (
                <Link href={`/whiskies/${b.id}`} className="flex-1 hover:text-amber-300">
                  <div className="text-xs text-neutral-500">
                    {d && (
                      <>
                        {COUNTRY_FLAG[d.country as WhiskyCountry]} {d.name_kr ?? d.name} · {d.region ?? ""}
                      </>
                    )}
                  </div>
                  <div className="font-medium">{b.name_kr ?? b.name}</div>
                  {b.name_kr && b.name_kr !== b.name && (
                    <div className="text-[11px] text-neutral-500">{b.name}</div>
                  )}
                  <div className="mt-0.5 text-xs text-neutral-500">
                    {formatAge(b.age_years, locale)} · {formatAbv(b.abv)}
                  </div>
                </Link>
              )}
              {it.purchase_price && (
                <span className="text-sm text-neutral-400">
                  {t("list.priceLabel", { price: Number(it.purchase_price).toLocaleString() })}
                </span>
              )}
              <form action={removeFromCollection}>
                <input type="hidden" name="item_id" value={it.id} />
                <button className="text-xs text-neutral-600 hover:text-red-400">{t("list.deleteItem")}</button>
              </form>
            </li>
          );
        })}
        {(!items || items.length === 0) && (
          <li className="rounded-md border border-neutral-800 bg-neutral-900/40 p-8 text-center text-sm text-neutral-500">
            {t("list.emptyIntro")}
            <Link href="/whiskies" className="text-amber-300 hover:underline">
              {t("list.emptyAddFromCatalog")}
            </Link>
          </li>
        )}
      </ul>
    </main>
  );
}
