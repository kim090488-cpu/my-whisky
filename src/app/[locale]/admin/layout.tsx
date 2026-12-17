import Link from "next/link";
import { redirect } from "next/navigation";
import { getAdminGuard } from "@/lib/admin/guards";

export const dynamic = "force-dynamic";

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const { user, isAdmin } = await getAdminGuard();
  if (!user) redirect("/login?next=/admin");
  if (!isAdmin) redirect("/me");

  return (
    <div>
      <div className="border-b border-amber-900/30 bg-amber-950/20">
        <nav className="mx-auto flex max-w-7xl flex-wrap items-center gap-x-5 gap-y-1 px-4 py-2 text-xs">
          <span className="font-semibold uppercase tracking-wider text-amber-300">관리</span>
          <Link href="/admin" className="text-neutral-300 hover:text-amber-200">대시보드</Link>
          <Link href="/admin/reports" className="text-neutral-300 hover:text-amber-200">신고 큐</Link>
          <Link href="/admin/feedback" className="text-neutral-300 hover:text-amber-200">문의·건의</Link>
          <Link href="/admin/users" className="text-neutral-300 hover:text-amber-200">사용자</Link>
          <Link href="/admin/distilleries" className="text-neutral-300 hover:text-amber-200">증류소</Link>
          <Link href="/admin/bottlings" className="text-neutral-300 hover:text-amber-200">보틀링</Link>
          <Link href="/admin/tastings" className="text-neutral-300 hover:text-amber-200">노트</Link>
          <Link href="/admin/comments" className="text-neutral-300 hover:text-amber-200">댓글</Link>
          <Link href="/admin/prices" className="text-neutral-300 hover:text-amber-200">시세</Link>
        </nav>
      </div>
      {children}
    </div>
  );
}
