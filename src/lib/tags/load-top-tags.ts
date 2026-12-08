import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/types/database";

/**
 * tastings.tags + posts.tags 집계해서 자주 쓰는 태그 top N 반환.
 * 노트/모먼트 작성 폼의 TagInput 자동완성용.
 *
 * Postgres array_agg + unnest + count 쿼리가 더 효율적이지만, 작은 커뮤니티
 * 규모에선 app-side 집계가 충분. 1000+1000건 스캔.
 */
export async function loadTopTags(
  supabase: SupabaseClient<Database>,
  limit = 15,
): Promise<string[]> {
  const [tastingsRes, postsRes] = await Promise.all([
    supabase.from("tastings").select("tags").not("tags", "is", null).limit(1000),
    supabase.from("posts").select("tags").not("tags", "is", null).limit(1000),
  ]);

  const counts = new Map<string, number>();
  for (const row of (tastingsRes.data ?? []) as Array<{ tags: string[] | null }>) {
    for (const tag of row.tags ?? []) {
      counts.set(tag, (counts.get(tag) ?? 0) + 1);
    }
  }
  for (const row of (postsRes.data ?? []) as Array<{ tags: string[] | null }>) {
    for (const tag of row.tags ?? []) {
      counts.set(tag, (counts.get(tag) ?? 0) + 1);
    }
  }

  return [...counts.entries()]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .slice(0, limit)
    .map(([tag]) => tag);
}
