import type { Metadata } from "next";
import Link from "next/link";
import { Clock } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { listBlogPosts, categoryLabel } from "@/lib/blog/posts";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "blog" });
  return {
    title: t("metaTitle"),
    description: t("metaDesc"),
    alternates: { canonical: "https://dswhiskey.com/blog" },
  };
}

export default async function BlogIndexPage() {
  const t = await getTranslations("blog");
  const posts = listBlogPosts();

  return (
    <main className="mx-auto max-w-3xl px-4 py-12 sm:py-16">
      <header className="mb-12">
        <p className="text-xs font-medium uppercase tracking-[0.2em] text-muted-foreground">
          {t("eyebrow")}
        </p>
        <h1 className="mt-3 font-serif text-4xl tracking-tight sm:text-5xl">
          {t("heading")}
        </h1>
        <p className="mt-4 text-base text-muted-foreground">
          {t("intro")}
        </p>
      </header>

      {posts.length === 0 ? (
        <p className="rounded-xl border border-border bg-card/40 p-10 text-center text-sm text-muted-foreground">
          {t("empty")}
        </p>
      ) : (
        <div className="space-y-6">
          {posts.map((post) => (
            <Link
              key={post.slug}
              href={`/blog/${post.slug}`}
              className="group block rounded-xl border border-border bg-card/40 p-6 transition-colors hover:border-foreground/30 hover:bg-card/70"
            >
              <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                <span className="rounded-full border border-amber-400/40 bg-amber-400/5 px-2 py-0.5 text-[10px] font-medium uppercase tracking-wider text-amber-300">
                  {categoryLabel(post.category)}
                </span>
                <time>{post.date}</time>
                <span className="inline-flex items-center gap-1">
                  <Clock className="size-3" />
                  {t("readingMinutes", { min: post.readingMinutes })}
                </span>
              </div>
              <h2 className="mt-3 font-serif text-xl tracking-tight text-foreground transition-colors group-hover:text-primary sm:text-2xl">
                {post.title}
              </h2>
              <p className="mt-2 text-sm leading-6 text-muted-foreground">
                {post.description}
              </p>
              {post.tags.length > 0 && (
                <div className="mt-4 flex flex-wrap gap-1.5">
                  {post.tags.map((tag) => (
                    <span
                      key={tag}
                      className="rounded-full border border-border bg-background/50 px-2 py-0.5 text-[10px] text-muted-foreground"
                    >
                      #{tag}
                    </span>
                  ))}
                </div>
              )}
            </Link>
          ))}
        </div>
      )}
    </main>
  );
}
