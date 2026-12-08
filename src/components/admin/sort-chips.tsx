import Link from "next/link";

export type SortOption = { value: string; label: string };

type Props = {
  basePath: string;
  options: SortOption[];
  /** 현재 선택된 값. 없거나 options에 없는 값이면 첫 번째가 기본. */
  current: string | undefined;
  /** basePath에 유지할 쿼리 파라미터 (sort·page 제외). */
  searchParams?: Record<string, string | undefined>;
};

export function SortChips({ basePath, options, current, searchParams }: Props) {
  const normalized = options.find((o) => o.value === current)?.value ?? options[0]?.value;

  const buildHref = (value: string) => {
    const sp = new URLSearchParams();
    for (const [k, v] of Object.entries(searchParams ?? {})) {
      if (v && k !== "sort" && k !== "page") sp.set(k, v);
    }
    // 기본값은 쿼리 생략 (URL 깔끔)
    if (value !== options[0]?.value) sp.set("sort", value);
    const qs = sp.toString();
    return qs ? `${basePath}?${qs}` : basePath;
  };

  return (
    <div className="mt-3 flex flex-wrap items-center gap-2 text-[11px]">
      <span className="text-neutral-500">정렬:</span>
      {options.map((o) => {
        const active = normalized === o.value;
        return (
          <Link
            key={o.value}
            href={buildHref(o.value)}
            className={
              "rounded-md border px-2.5 py-1 transition " +
              (active
                ? "border-amber-500 bg-amber-400/10 text-amber-200"
                : "border-neutral-800 text-neutral-400 hover:border-neutral-600 hover:text-neutral-200")
            }
          >
            {o.label}
          </Link>
        );
      })}
    </div>
  );
}
