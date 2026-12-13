import type { MetadataRoute } from "next";
import { createClient } from "@/lib/supabase/server";
import { listBlogPosts } from "@/lib/blog/posts";

const BASE = "https://dswhiskey.com";

export const dynamic = "force-dynamic";
export const revalidate = 3600;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const now = new Date();
  const staticRoutes: MetadataRoute.Sitemap = [
    { url: `${BASE}/`,                lastModified: now, changeFrequency: "daily",   priority: 1 },
    { url: `${BASE}/whiskies`,        lastModified: now, changeFrequency: "daily",   priority: 0.9 },
    { url: `${BASE}/distilleries`,    lastModified: now, changeFrequency: "weekly",  priority: 0.8 },
    { url: `${BASE}/tastings`,        lastModified: now, changeFrequency: "hourly",  priority: 0.8 },
    { url: `${BASE}/ranking`,         lastModified: now, changeFrequency: "daily",   priority: 0.7 },
    { url: `${BASE}/picks`,           lastModified: now, changeFrequency: "daily",   priority: 0.7 },
    { url: `${BASE}/posts`,           lastModified: now, changeFrequency: "hourly",  priority: 0.7 },
    { url: `${BASE}/community`,       lastModified: now, changeFrequency: "hourly",  priority: 0.6 },
    { url: `${BASE}/community/shelves`, lastModified: now, changeFrequency: "daily",  priority: 0.6 },
    { url: `${BASE}/curator`,         lastModified: now, changeFrequency: "monthly", priority: 0.5 },
    { url: `${BASE}/about`,           lastModified: now, changeFrequency: "monthly", priority: 0.5 },
    { url: `${BASE}/help`,            lastModified: now, changeFrequency: "monthly", priority: 0.4 },
    { url: `${BASE}/changelog`,       lastModified: now, changeFrequency: "weekly",  priority: 0.3 },
    { url: `${BASE}/blog`,            lastModified: now, changeFrequency: "weekly",  priority: 0.6 },
    { url: `${BASE}/privacy`,         lastModified: now, changeFrequency: "yearly",  priority: 0.2 },
    { url: `${BASE}/terms`,           lastModified: now, changeFrequency: "yearly",  priority: 0.2 },
  ];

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

    const bottlingRoutes: MetadataRoute.Sitemap = (bottlings ?? []).map((b) => ({
      url: `${BASE}/whiskies/${b.id}`,
      lastModified: b.updated_at ? new Date(b.updated_at) : now,
      changeFrequency: "weekly" as const,
      priority: 0.6,
    }));

    const distilleryRoutes: MetadataRoute.Sitemap = (distilleries ?? []).map((d) => ({
      url: `${BASE}/distilleries/${d.id}`,
      lastModified: now,
      changeFrequency: "monthly" as const,
      priority: 0.5,
    }));

    const blogRoutes: MetadataRoute.Sitemap = listBlogPosts().map((post) => ({
      url: `${BASE}/blog/${post.slug}`,
      lastModified: new Date(post.date),
      changeFrequency: "monthly" as const,
      priority: 0.7,
    }));

    return [...staticRoutes, ...bottlingRoutes, ...distilleryRoutes, ...blogRoutes];
  } catch {
    const blogRoutes: MetadataRoute.Sitemap = listBlogPosts().map((post) => ({
      url: `${BASE}/blog/${post.slug}`,
      lastModified: new Date(post.date),
      changeFrequency: "monthly" as const,
      priority: 0.7,
    }));
    return [...staticRoutes, ...blogRoutes];
  }
}
