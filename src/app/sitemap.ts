import type { MetadataRoute } from "next";
import { createClient } from "@/lib/supabase/server";
import { listBlogPosts } from "@/lib/blog/posts";
import { routing } from "@/i18n/routing";

const BASE = "https://dswhiskey.com";

export const dynamic = "force-dynamic";
export const revalidate = 3600;

// locale prefix 규칙: ko = no prefix (default), en = `/en`
function localePath(locale: string): string {
  return locale === routing.defaultLocale ? "" : `/${locale}`;
}

// 각 경로에 대해 ko·en 두 URL을 만든다 + 서로를 alternates.languages로 가리킨다.
function withAlternates(path: string, base: Omit<MetadataRoute.Sitemap[number], "url" | "alternates">): MetadataRoute.Sitemap {
  const languages: Record<string, string> = {};
  for (const loc of routing.locales) {
    languages[loc] = `${BASE}${localePath(loc)}${path}`;
  }
  return routing.locales.map((loc) => ({
    ...base,
    url: `${BASE}${localePath(loc)}${path}`,
    alternates: { languages },
  }));
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const now = new Date();

  const staticPaths: Array<{ path: string; base: Omit<MetadataRoute.Sitemap[number], "url" | "alternates"> }> = [
    { path: "/",                  base: { lastModified: now, changeFrequency: "daily",   priority: 1 } },
    { path: "/whiskies",          base: { lastModified: now, changeFrequency: "daily",   priority: 0.9 } },
    { path: "/distilleries",      base: { lastModified: now, changeFrequency: "weekly",  priority: 0.8 } },
    { path: "/tastings",          base: { lastModified: now, changeFrequency: "hourly",  priority: 0.8 } },
    { path: "/ranking",           base: { lastModified: now, changeFrequency: "daily",   priority: 0.7 } },
    { path: "/picks",             base: { lastModified: now, changeFrequency: "daily",   priority: 0.7 } },
    { path: "/posts",             base: { lastModified: now, changeFrequency: "hourly",  priority: 0.7 } },
    { path: "/community",         base: { lastModified: now, changeFrequency: "hourly",  priority: 0.6 } },
    { path: "/community/shelves", base: { lastModified: now, changeFrequency: "daily",   priority: 0.6 } },
    { path: "/curator",           base: { lastModified: now, changeFrequency: "monthly", priority: 0.5 } },
    { path: "/about",             base: { lastModified: now, changeFrequency: "monthly", priority: 0.5 } },
    { path: "/help",              base: { lastModified: now, changeFrequency: "monthly", priority: 0.4 } },
    { path: "/changelog",         base: { lastModified: now, changeFrequency: "weekly",  priority: 0.3 } },
    { path: "/blog",              base: { lastModified: now, changeFrequency: "weekly",  priority: 0.6 } },
    { path: "/privacy",           base: { lastModified: now, changeFrequency: "yearly",  priority: 0.2 } },
    { path: "/terms",             base: { lastModified: now, changeFrequency: "yearly",  priority: 0.2 } },
  ];

  const staticRoutes: MetadataRoute.Sitemap = staticPaths.flatMap((p) => withAlternates(p.path, p.base));

  try {
    const supabase = await createClient();

    const { data: bottlings } = await supabase
      .from("bottlings")
      .select("id, updated_at")
      .limit(2000)
      .order("updated_at", { ascending: false });

    const { data: distilleries } = await supabase
      .from("distilleries")
      .select("id")
      .limit(500);

    const bottlingRoutes: MetadataRoute.Sitemap = (bottlings ?? []).flatMap((b) =>
      withAlternates(`/whiskies/${b.id}`, {
        lastModified: b.updated_at ? new Date(b.updated_at) : now,
        changeFrequency: "weekly" as const,
        priority: 0.6,
      }),
    );

    const distilleryRoutes: MetadataRoute.Sitemap = (distilleries ?? []).flatMap((d) =>
      withAlternates(`/distilleries/${d.id}`, {
        lastModified: now,
        changeFrequency: "monthly" as const,
        priority: 0.5,
      }),
    );

    const blogRoutes: MetadataRoute.Sitemap = listBlogPosts().flatMap((post) =>
      withAlternates(`/blog/${post.slug}`, {
        lastModified: new Date(post.date),
        changeFrequency: "monthly" as const,
        priority: 0.7,
      }),
    );

    return [...staticRoutes, ...bottlingRoutes, ...distilleryRoutes, ...blogRoutes];
  } catch {
    const blogRoutes: MetadataRoute.Sitemap = listBlogPosts().flatMap((post) =>
      withAlternates(`/blog/${post.slug}`, {
        lastModified: new Date(post.date),
        changeFrequency: "monthly" as const,
        priority: 0.7,
      }),
    );
    return [...staticRoutes, ...blogRoutes];
  }
}
