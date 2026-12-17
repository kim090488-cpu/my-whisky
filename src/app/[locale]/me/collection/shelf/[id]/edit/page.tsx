import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { updateShelf, deleteShelf } from "@/lib/shelves/actions";
import { SHELF_THEMES, SHELF_THEME_LIST } from "@/lib/shelves/theme";

export const dynamic = "force-dynamic";

type Params = Promise<{ id: string }>;

export async function generateMetadata({ params }: { params: Params }) {
  const { id } = await params;
  const supabase = await createClient();
  const { data } = await supabase.from("collection_shelves").select("name").eq("id", id).maybeSingle();
  return { title: `${data?.name ?? "선반"} 편집 · ds.whiskey` };
}

export default async function EditShelfPage({ params }: { params: Params }) {
  const { id } = await params;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect(`/login?next=/me/collection/shelf/${id}/edit`);

  const { data: shelf } = await supabase
    .from("collection_shelves")
    .select("id, name, theme, is_public, user_id")
    .eq("id", id)
    .maybeSingle();
  if (!shelf || shelf.user_id !== user.id) notFound();

  return (
    <main className="mx-auto max-w-md px-4 py-8">
      <Link href={`/me/collection/shelf/${id}`} className="text-sm text-muted-foreground hover:text-foreground">
        ← 선반으로
      </Link>
      <h1 className="mt-3 font-serif text-2xl tracking-tight">선반 편집</h1>

      <form action={updateShelf} className="mt-6 space-y-6">
        <input type="hidden" name="id" value={shelf.id} />

        <div>
          <label htmlFor="name" className="text-xs font-medium text-muted-foreground">
            선반 이름
          </label>
          <input
            id="name"
            name="name"
            type="text"
            required
            maxLength={40}
            defaultValue={shelf.name}
            className="mt-2 w-full rounded-md border border-border bg-background px-3 py-2 text-sm focus:border-primary focus:outline-none"
          />
        </div>

        <div>
          <div className="text-xs font-medium text-muted-foreground">테마</div>
          <div className="mt-2 grid grid-cols-2 gap-3">
            {SHELF_THEME_LIST.map((theme) => {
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
                    defaultChecked={shelf.theme === theme}
                    className="peer sr-only"
                  />
                  <div className="peer-checked:ring-2 peer-checked:ring-primary absolute inset-0 rounded-xl ring-inset" />
                  <div className="text-center">
                    <div className="text-2xl">{spec.emoji}</div>
                    <div className="mt-1 text-sm font-medium">{spec.label}</div>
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
            defaultChecked={shelf.is_public}
            className="size-4 accent-primary"
          />
          <span>공개 (다른 유저가 내 프로필에서 볼 수 있어요)</span>
        </label>

        <button
          type="submit"
          className="w-full rounded-md bg-primary py-3 text-sm font-medium text-primary-foreground"
        >
          저장
        </button>
      </form>

      <form action={deleteShelf} className="mt-8 border-t border-border pt-6">
        <input type="hidden" name="id" value={shelf.id} />
        <p className="text-xs text-muted-foreground">
          선반을 삭제해도 안의 보틀은 '기본 선반'으로 이동돼요.
        </p>
        <button
          type="submit"
          className="mt-3 w-full rounded-md border border-rose-900/60 bg-rose-950/20 py-2 text-sm text-rose-300 hover:bg-rose-950/40"
        >
          선반 삭제
        </button>
      </form>
    </main>
  );
}
