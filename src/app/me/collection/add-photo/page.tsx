import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { AddPhotoCapture } from "./_capture";

export const dynamic = "force-dynamic";
export const metadata = { title: "보틀 사진 올리기 · ds.whiskey" };

export default async function AddPhotoPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login?next=/me/collection/add-photo");

  return (
    <main className="mx-auto max-w-md px-4 py-6">
      <Link href="/me/collection/shelf" className="text-sm text-muted-foreground hover:text-foreground">
        ← 내 선반장
      </Link>
      <h1 className="mt-3 font-serif text-2xl tracking-tight">보틀 사진 올리기</h1>
      <p className="mt-1 text-sm text-muted-foreground">
        가이드에 병을 맞춰 촬영 → 배경 자동 제거 → 선반에 추가
      </p>
      <div className="mt-6">
        <AddPhotoCapture userId={user.id} />
      </div>
    </main>
  );
}
