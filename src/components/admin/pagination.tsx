import Link from "next/link";

type Props = {
  basePath: string;
  page: number;
  perPage: number;
  total: number;
  /** basePath에 유지할 쿼리 파라미터 (page 제외). */
  searchParams?: Record<string, string | undefined>;
};

export function Pagination({ basePath, page, perPage, total, searchParams }: Props) {
  const totalPages = Math.max(1, Math.ceil(total / perPage));
  const hasPrev = page > 1;
  const hasNext = page < totalPages;

  const buildHref = (p: number) => {
    const sp = new URLSearchParams();
    for (const [k, v] of Object.entries(searchParams ?? {})) {
      if (v && k !== "page") sp.set(k, v);
    }
    if (p > 1) sp.set("page", String(p));
    const qs = sp.toString();
    return qs ? `${basePath}?${qs}` : basePath;
  };

  const start = total === 0 ? 0 : (page - 1) * perPage + 1;
  const end = Math.min(page * perPage, total);

  return (
    <div className="mt-6 flex items-center justify-between gap-3 text-xs">
      <span className="text-neutral-500">
        {total === 0
          ? "결과 없음"
          : `${total.toLocaleString()}건 중 ${start.toLocaleString()}~${end.toLocaleString()}`}
      </span>
      <div className="flex items-center gap-2">
        {hasPrev ? (
          <Link
            href={buildHref(page - 1)}
            className="rounded-md border border-neutral-700 px-3 py-1.5 text-neutral-300 hover:border-amber-500 hover:text-amber-200"
          >
            ← 이전
          </Link>
        ) : (
          <span className="rounded-md border border-neutral-900 px-3 py-1.5 text-neutral-700">
            ← 이전
          </span>
        )}
        <span className="text-neutral-400 tabular-nums">
          {page} / {totalPages}
        </span>
        {hasNext ? (
          <Link
            href={buildHref(page + 1)}
            className="rounded-md border border-neutral-700 px-3 py-1.5 text-neutral-300 hover:border-amber-500 hover:text-amber-200"
          >
            다음 →
          </Link>
        ) : (
          <span className="rounded-md border border-neutral-900 px-3 py-1.5 text-neutral-700">
            다음 →
          </span>
        )}
      </div>
    </div>
  );
}
